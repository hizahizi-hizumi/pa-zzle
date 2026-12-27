import { useLayoutEffect, useRef, useState } from "react";
import type {
  ShuttleParkingColor,
  ShuttleParkingLot,
  ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import type { ShuttleParkingExitMotion } from "@/games/shuttle-parking/ui/board/exit-motion";
import { fastForwardAnimation } from "@/games/shuttle-parking/ui/board/fast-forward";
import { PERSON_SIZE } from "@/games/shuttle-parking/ui/board/person-dimensions";
import {
  getBayCarSize,
  ShuttleParkingCarBody,
} from "@/games/shuttle-parking/ui/board/ShuttleParkingCarBody";
import { ShuttleParkingPersonShape } from "@/games/shuttle-parking/ui/board/ShuttleParkingPersonShape";
import { getShuttleParkingSeatLanding } from "@/games/shuttle-parking/ui/board/seat-landing";
import { MOTION_EASING } from "@/lib/motion";

type ShuttleParkingTrafficProps = {
  lot: ShuttleParkingLot;
  passengers: readonly ShuttleParkingColor[];
  motion: ShuttleParkingExitMotion;
  /** 走る車が出ていく側の辺。 */
  side: ShuttleParkingSide;
  /** `Date.now()` の時刻。続けて車を出すと、動きの途中で終わりが早まる。 */
  startTime: number;
  endTime: number;
};

type Box = { x: number; y: number; width: number; height: number };
type Size = { width: number; height: number };
type Stop = {
  x: number;
  y: number;
  rotationDeg?: number;
  scale?: number;
  size?: Size;
};
type Route = {
  size: Box;
  keyframes: Keyframe[];
  /** 車が向きを変えても席の形を傾けないための、逆向きの回転。 */
  seatGlyphKeyframes?: Keyframe[];
};

/** 場面の左上を原点とした、中心と大きさ。 */
function measure(scene: HTMLElement, element: Element): Box {
  const origin = scene.getBoundingClientRect();
  const rect = element.getBoundingClientRect();
  return {
    x: rect.left - origin.left + rect.width / 2,
    y: rect.top - origin.top + rect.height / 2,
    width: rect.width,
    height: rect.height,
  };
}

/** 区間の長短で速さが変わらないよう、通る点の割合を道のりから決める。 */
function getRouteOffsets(stops: readonly Stop[]): number[] {
  const travelled = [0];
  for (const [index, stop] of stops.entries()) {
    const previous = stops[index - 1];
    if (!previous) continue;
    travelled.push(
      travelled.at(-1)! + Math.hypot(stop.x - previous.x, stop.y - previous.y),
    );
  }
  const total = travelled.at(-1)! || 1;
  return travelled.map((distance, index) =>
    index === stops.length - 1 ? 1 : distance / total,
  );
}

function createRouteKeyframes(stops: readonly Stop[]): Keyframe[] {
  const offsets = getRouteOffsets(stops);
  return stops.map(({ x, y, rotationDeg = 0, scale = 1, size }, index) => ({
    offset: offsets[index]!,
    opacity: 1,
    transform: `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${rotationDeg}deg) scale(${scale})`,
    ...(size && { width: `${size.width}px`, height: `${size.height}px` }),
  }));
}

function createSeatGlyphKeyframes(stops: readonly Stop[]): Keyframe[] {
  const offsets = getRouteOffsets(stops);
  return stops.map(({ rotationDeg = 0 }, index) => ({
    offset: offsets[index]!,
    rotate: `${-rotationDeg}deg`,
  }));
}

/** 待機枠へ向かう車の中心が、駐車場の上の端からどれだけ外側を通るか。いちばん上の段に止まっている車をなるべく踏まないようにする。 */
const ROAD_CENTER_CELLS = 0.25;

/** `ShuttleParkingPlay` の、盤面を切り取る `main` の `px-6` に合わせる。 */
const SCENE_SIDE_MARGIN_PX = 24;

/** 曲がる車が駐車場の右へはみ出す幅。止まっている車をなるべく隠さず、盤面を切り取る端や画面の右端で切れないようにする。 */
function getTurnOverhang(lotElement: Element, cell: number): number {
  const room = Math.min(
    SCENE_SIDE_MARGIN_PX,
    window.innerWidth - lotElement.getBoundingClientRect().right,
  );
  return Math.min(cell / 2, room - 2);
}

/** 右へ出た車が上を向くまで。向きごとの横幅から、画面の右端で切れない位置を求める。 */
function listRightTurnStops({
  start,
  width,
  height,
  rightEnd,
  roadY,
}: {
  start: { x: number; y: number };
  width: number;
  height: number;
  rightEnd: number;
  roadY: number;
}): Stop[] {
  return [0, 22.5, 45, 67.5, 90]
    .map((degrees) => {
      const angle = (degrees * Math.PI) / 180;
      const halfSpan = (width * Math.cos(angle) + height * Math.sin(angle)) / 2;
      return {
        x: rightEnd - halfSpan,
        y: Math.max(roadY, start.y - (width / 2) * Math.sin(angle)),
        rotationDeg: -degrees,
      };
    })
    .concat({
      x: rightEnd - height / 2,
      y: roadY,
      rotationDeg: -90,
    });
}

function planDrive(
  scene: HTMLElement,
  lot: ShuttleParkingLot,
  side: ShuttleParkingSide,
  motion: Extract<ShuttleParkingExitMotion, { type: "driving" }>,
): Route | null {
  const lotElement = scene.querySelector("[data-lot]");
  const bayElement = scene.querySelector(`[data-bay="${motion.bayIndex}"]`);
  const car = lot.cars[motion.carId];
  if (!lotElement || !bayElement || !car) return null;
  const lotBox = measure(scene, lotElement);
  const bay = measure(scene, bayElement);
  const cell = lotBox.width / lot.size;
  const left = lotBox.x - lotBox.width / 2;
  const top = lotBox.y - lotBox.height / 2;
  const right = left + lotBox.width;
  const horizontal = car.orientation === "horizontal";
  const width = cell * (horizontal ? car.capacity : 1);
  const height = cell * (horizontal ? 1 : car.capacity);
  const start = {
    x: left + cell * car.column + width / 2,
    y: top + cell * car.row + height / 2,
  };
  const roadY = top - cell * ROAD_CENTER_CELLS;
  const parked = getBayCarSize(bay);
  const parkedSize = horizontal
    ? { width: parked.length, height: parked.width }
    : { width: parked.width, height: parked.length };
  const arrival: Stop = {
    x: bay.x,
    y: bay.y,
    // 待機枠では必ず右を向く。
    rotationDeg: horizontal ? 0 : 90,
    size: parkedSize,
  };
  const straight: Stop = { ...start, rotationDeg: 0 };
  const stops: Stop[] =
    side === "right"
      ? [
          straight,
          ...listRightTurnStops({
            start,
            width,
            height,
            rightEnd: right + getTurnOverhang(lotElement, cell),
            roadY,
          }),
          { x: bay.x, y: roadY, rotationDeg: -90 },
          arrival,
        ]
      : [
          straight,
          { x: start.x, y: roadY, rotationDeg: 0 },
          // 横を向く間に画面の端からはみ出さないよう、着くときの長さへ縮めながら曲がる。
          bay.x > start.x
            ? {
                x: bay.x,
                y: roadY,
                rotationDeg: 90,
                size: parkedSize,
              }
            : { x: bay.x, y: roadY, rotationDeg: 0 },
          arrival,
        ];
  return {
    size: { ...start, width, height },
    keyframes: createRouteKeyframes(
      stops.map((stop) => ({ size: { width, height }, ...stop })),
    ),
    seatGlyphKeyframes: createSeatGlyphKeyframes(stops),
  };
}

/** 列から席へ、跳んで乗り込む高さ。場面の上の余白からはみ出さない高さにする。 */
const BOARDING_HOP_PX = 4;

function planBoarding(
  scene: HTMLElement,
  passengers: readonly ShuttleParkingColor[],
  motion: Extract<ShuttleParkingExitMotion, { type: "boarding" }>,
): Route | null {
  const passenger = scene.querySelector(
    `[data-passenger="${motion.passengerIndex}"] > rect`,
  );
  const car = scene.querySelector(`li[data-car-id="${motion.carId}"]`);
  const seat = car?.querySelectorAll("[data-seat] > circle")[motion.seat];
  const bayElement = scene.querySelector(`[data-bay="${motion.bayIndex}"]`);
  if (!passenger || !car || !seat || !bayElement) return null;
  const from = measure(scene, passenger);
  const bay = measure(scene, bayElement);
  // 車は左へ詰める動きの途中のことがあるので、着く先は動かない枠から求める。
  const carBox = measure(scene, car);
  const seatBox = measure(scene, seat);
  const landing = getShuttleParkingSeatLanding(
    from,
    seatBox.width / 2,
    passengers[motion.passengerIndex]!,
  );
  const to = {
    x: bay.x + seatBox.x - carBox.x,
    y: bay.y + seatBox.y - carBox.y + landing.offsetY,
    scale: landing.scale,
  };
  return {
    size: from,
    keyframes: createRouteKeyframes([
      from,
      {
        x: (from.x + to.x) / 2,
        y: Math.min(from.y, to.y) - BOARDING_HOP_PX,
        scale: 1.2,
      },
      to,
    ]),
  };
}

/** 車が駐車場の縁を通って待機枠へ入る動きと、乗客が列から席へ移る動きを、場面全体に重ねて描く。 */
export function ShuttleParkingTraffic({
  lot,
  passengers,
  motion,
  side,
  startTime,
  endTime,
}: ShuttleParkingTrafficProps) {
  const travellerRef = useRef<HTMLSpanElement>(null);
  const animationsRef = useRef<readonly Animation[]>([]);
  const [lengthRatio, setLengthRatio] = useState(() =>
    motion.type === "driving" ? lot.cars[motion.carId]!.capacity : 1,
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: 1つの動きにつき1度だけ作る。別の動きは key で作り直す
  useLayoutEffect(() => {
    const traveller = travellerRef.current;
    const scene = traveller?.closest<HTMLElement>("[data-scene]");
    if (!scene || typeof traveller?.animate !== "function") return;
    const plan =
      motion.type === "driving"
        ? planDrive(scene, lot, side, motion)
        : planBoarding(scene, passengers, motion);
    if (!plan) return;
    traveller.style.width = `${plan.size.width}px`;
    traveller.style.height = `${plan.size.height}px`;
    const timing = {
      duration: endTime - startTime,
      easing: MOTION_EASING.standard,
      fill: "forwards",
    } as const;
    const { seatGlyphKeyframes } = plan;
    const animations = [
      traveller.animate(plan.keyframes, timing),
      ...(seatGlyphKeyframes
        ? Array.from(traveller.querySelectorAll("[data-seat-glyph]"), (glyph) =>
            glyph.animate(seatGlyphKeyframes, timing),
          )
        : []),
    ];
    for (const animation of animations) {
      animation.currentTime = Math.max(0, Date.now() - startTime);
    }
    animationsRef.current = animations;
    return () => {
      for (const animation of animations) animation.cancel();
    };
  }, []);

  // 引き伸ばすと席の形や車体の角がゆがむので、変わっていく長さに合わせて車を描き直す。
  useLayoutEffect(() => {
    const traveller = travellerRef.current;
    if (
      motion.type !== "driving" ||
      !traveller ||
      typeof ResizeObserver === "undefined"
    ) {
      return;
    }
    const lengthObserver = new ResizeObserver((entries) => {
      const size = entries.at(-1)?.contentRect;
      if (!size?.width || !size.height) return;
      setLengthRatio(
        Math.max(size.width, size.height) / Math.min(size.width, size.height),
      );
    });
    lengthObserver.observe(traveller);
    return () => lengthObserver.disconnect();
  }, [motion.type]);

  // 次の車を出して終わりが早まったら、今の位置から早送りする。
  useLayoutEffect(() => {
    for (const animation of animationsRef.current) {
      fastForwardAnimation(animation, endTime);
    }
  }, [endTime]);

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-4"
    >
      <span
        ref={travellerRef}
        data-traffic={motion.type}
        className="absolute top-0 left-0 opacity-0"
      >
        {motion.type === "driving" ? (
          <ShuttleParkingCarBody
            car={lot.cars[motion.carId]!}
            front={side}
            place={{ type: "driving", lengthRatio }}
          />
        ) : (
          <svg
            viewBox={`${-PERSON_SIZE.width / 2} ${-PERSON_SIZE.height} ${PERSON_SIZE.width} ${PERSON_SIZE.height}`}
            className="block size-full overflow-visible"
          >
            <ShuttleParkingPersonShape
              color={passengers[motion.passengerIndex]!}
            />
          </svg>
        )}
      </span>
    </span>
  );
}
