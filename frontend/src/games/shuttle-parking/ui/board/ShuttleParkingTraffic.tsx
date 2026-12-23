import { useLayoutEffect, useRef } from "react";
import type {
  ShuttleParkingColor,
  ShuttleParkingLot,
  ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import type { ShuttleParkingExitMotion } from "@/games/shuttle-parking/ui/board/exit-motion";
import { fastForwardAnimation } from "@/games/shuttle-parking/ui/board/fast-forward";
import {
  getBayCarSize,
  ShuttleParkingCarBody,
} from "@/games/shuttle-parking/ui/board/ShuttleParkingCarBody";
import { SHUTTLE_PARKING_ROAD_BAND_CELLS } from "@/games/shuttle-parking/ui/board/ShuttleParkingLot";
import { ShuttleParkingPerson } from "@/games/shuttle-parking/ui/board/ShuttleParkingPerson";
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
type Stop = { x: number; y: number; transform?: string; clipPath?: string };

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
function createRouteKeyframes(stops: readonly Stop[]): Keyframe[] {
  const travelled = [0];
  for (const [index, stop] of stops.entries()) {
    const previous = stops[index - 1];
    if (!previous) continue;
    travelled.push(
      travelled.at(-1)! + Math.hypot(stop.x - previous.x, stop.y - previous.y),
    );
  }
  const total = travelled.at(-1)! || 1;
  return stops.map(({ x, y, transform = "", clipPath = "none" }, index) => ({
    offset: index === stops.length - 1 ? 1 : travelled[index]! / total,
    opacity: 1,
    clipPath,
    transform: `translate(${x}px, ${y}px) translate(-50%, -50%) ${transform}`,
  }));
}

/** 場面の左右にある余白のうち、曲がる車がはみ出してよい幅。 */
const TURN_OVERHANG_PX = 6;

/** 右へ出た車が上を向くまで。向きごとの横幅から、画面の右端で切れない位置を求める。 */
function listRightTurnStops({
  start,
  width,
  height,
  right,
  roadY,
}: {
  start: { x: number; y: number };
  width: number;
  height: number;
  right: number;
  roadY: number;
}): Stop[] {
  return [0, 22.5, 45, 67.5, 90]
    .map((degrees) => {
      const angle = (degrees * Math.PI) / 180;
      const halfSpan = (width * Math.cos(angle) + height * Math.sin(angle)) / 2;
      return {
        x: right + TURN_OVERHANG_PX - halfSpan,
        y: Math.max(roadY, start.y - (width / 2) * Math.sin(angle)),
        transform: `rotate(${-degrees}deg) scale(1, 1)`,
      };
    })
    .concat({
      x: right + TURN_OVERHANG_PX - height / 2,
      y: roadY,
      transform: "rotate(-90deg) scale(1, 1)",
    });
}

function planDrive(
  scene: HTMLElement,
  lot: ShuttleParkingLot,
  side: ShuttleParkingSide,
  motion: Extract<ShuttleParkingExitMotion, { type: "driving" }>,
): { size: Box; keyframes: Keyframe[] } | null {
  const lotElement = scene.querySelector("[data-lot]");
  const bayElement = scene.querySelector(`[data-bay="${motion.bayIndex}"]`);
  const car = lot.cars[motion.carId];
  if (!lotElement || !bayElement || !car) return null;
  const lotBox = measure(scene, lotElement);
  const bay = measure(scene, bayElement);
  const cell = lotBox.width / (lot.size + SHUTTLE_PARKING_ROAD_BAND_CELLS * 2);
  const left = lotBox.x - lotBox.width / 2;
  const top = lotBox.y - lotBox.height / 2;
  const right = left + lotBox.width;
  const horizontal = car.orientation === "horizontal";
  const width = cell * (horizontal ? car.capacity : 1);
  const height = cell * (horizontal ? 1 : car.capacity);
  const start = {
    x: left + cell * (SHUTTLE_PARKING_ROAD_BAND_CELLS + car.column) + width / 2,
    y: top + cell * (SHUTTLE_PARKING_ROAD_BAND_CELLS + car.row) + height / 2,
  };
  const roadY = top + (cell * SHUTTLE_PARKING_ROAD_BAND_CELLS) / 2;
  const parked = getBayCarSize(bay);
  // 待機枠では必ず右を向く。
  const parkedScale = horizontal
    ? `scale(${parked.length / width}, ${parked.width / height})`
    : `scale(${parked.width / width}, ${parked.length / height})`;
  const arrival: Stop = {
    x: bay.x,
    y: bay.y,
    transform: `rotate(${horizontal ? 0 : 90}deg) ${parkedScale}`,
  };
  const straight: Stop = { ...start, transform: "rotate(0deg) scale(1, 1)" };
  const stops: Stop[] =
    side === "right"
      ? [
          straight,
          ...listRightTurnStops({ start, width, height, right, roadY }),
          { x: bay.x, y: roadY, transform: "rotate(-90deg) scale(1, 1)" },
          arrival,
        ]
      : [
          straight,
          { x: start.x, y: roadY, transform: "rotate(0deg) scale(1, 1)" },
          // 横を向く間に画面の端からはみ出さないよう、着くときの長さへ縮めながら曲がる。
          bay.x > start.x
            ? {
                x: bay.x,
                y: roadY,
                transform: `rotate(90deg) ${parkedScale}`,
              }
            : { x: bay.x, y: roadY, transform: "rotate(0deg) scale(1, 1)" },
          arrival,
        ];
  return {
    size: { ...start, width, height },
    keyframes: createRouteKeyframes(stops),
  };
}

/** 列から席へ、跳んで乗り込む高さ。場面の上の余白からはみ出さない高さにする。 */
const BOARDING_HOP_PX = 4;

function planBoarding(
  scene: HTMLElement,
  motion: Extract<ShuttleParkingExitMotion, { type: "boarding" }>,
): { size: Box; keyframes: Keyframe[] } | null {
  const passenger = scene.querySelector(
    `[data-passenger="${motion.passengerIndex}"]`,
  );
  const car = scene.querySelector(`li[data-car-id="${motion.carId}"]`);
  const seat = car?.querySelectorAll("[data-seat]")[motion.seat];
  const bayElement = scene.querySelector(`[data-bay="${motion.bayIndex}"]`);
  if (!passenger || !car || !seat || !bayElement) return null;
  const from = measure(scene, passenger);
  const bay = measure(scene, bayElement);
  // 車は左へ詰める動きの途中のことがあるので、着く先は動かない枠から求める。
  const carBox = measure(scene, car);
  const seatBox = measure(scene, seat);
  const landing = getShuttleParkingSeatLanding(from, seatBox.width / 2);
  const to = {
    x: bay.x + seatBox.x - carBox.x,
    y: bay.y + seatBox.y - carBox.y + landing.offsetY,
    transform: `scale(${landing.scale})`,
    // 席の穴に沈み、肩から下を見せない。
    clipPath: "inset(0 0 40% 0)",
  };
  return {
    size: from,
    keyframes: createRouteKeyframes([
      from,
      {
        x: (from.x + to.x) / 2,
        y: Math.min(from.y, to.y) - BOARDING_HOP_PX,
        transform: "scale(1.2)",
        clipPath: "inset(0 0 0% 0)",
      },
      to,
    ]),
  };
}

/** 車が駐車場の外周を通って待機枠へ入る動きと、乗客が列から席へ移る動きを、場面全体に重ねて描く。 */
export function ShuttleParkingTraffic({
  lot,
  passengers,
  motion,
  side,
  startTime,
  endTime,
}: ShuttleParkingTrafficProps) {
  const travellerRef = useRef<HTMLSpanElement>(null);
  const animationRef = useRef<Animation | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 1つの動きにつき1度だけ作る。別の動きは key で作り直す
  useLayoutEffect(() => {
    const traveller = travellerRef.current;
    const scene = traveller?.closest<HTMLElement>("[data-scene]");
    if (!scene || typeof traveller?.animate !== "function") return;
    const plan =
      motion.type === "driving"
        ? planDrive(scene, lot, side, motion)
        : planBoarding(scene, motion);
    if (!plan) return;
    traveller.style.width = `${plan.size.width}px`;
    traveller.style.height = `${plan.size.height}px`;
    const animation = traveller.animate(plan.keyframes, {
      duration: endTime - startTime,
      easing: MOTION_EASING.standard,
      fill: "forwards",
    });
    animation.currentTime = Math.max(0, Date.now() - startTime);
    animationRef.current = animation;
    return () => animation.cancel();
  }, []);

  // 次の車を出して終わりが早まったら、今の位置から早送りする。
  useLayoutEffect(() => {
    if (animationRef.current) {
      fastForwardAnimation(animationRef.current, endTime);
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
            place={{ type: "lot" }}
          />
        ) : (
          <ShuttleParkingPerson
            color={passengers[motion.passengerIndex]!}
            className="block size-full"
          />
        )}
      </span>
    </span>
  );
}
