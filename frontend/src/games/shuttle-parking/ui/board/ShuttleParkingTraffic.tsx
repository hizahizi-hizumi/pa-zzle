import { useLayoutEffect, useRef } from "react";
import type {
  ShuttleParkingColor,
  ShuttleParkingLot,
  ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import type { ShuttleParkingExitMotion } from "@/games/shuttle-parking/ui/board/exit-motion";
import { SHUTTLE_PARKING_BAY_PADDING_PX } from "@/games/shuttle-parking/ui/board/ShuttleParkingBays";
import {
  getOpenCarSize,
  ShuttleParkingCarBody,
} from "@/games/shuttle-parking/ui/board/ShuttleParkingCarBody";
import { SHUTTLE_PARKING_ROAD_BAND_CELLS } from "@/games/shuttle-parking/ui/board/ShuttleParkingLot";
import { shuttleParkingColorPaints } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";
import { MOTION_EASING } from "@/lib/motion";

type ShuttleParkingTrafficProps = {
  lot: ShuttleParkingLot;
  passengers: readonly ShuttleParkingColor[];
  /** 走る車が出ていく側の辺。 */
  side: ShuttleParkingSide;
  motion: ShuttleParkingExitMotion;
  /** 出庫の `Date.now()` の時刻。開き直しても続きから動かすために使う。 */
  startedAt: number;
};

type Box = { x: number; y: number; width: number; height: number };
type Stop = { x: number; y: number; transform?: string };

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
  return stops.map(({ x, y, transform = "" }, index) => ({
    offset: index === stops.length - 1 ? 1 : travelled[index]! / total,
    opacity: 1,
    transform: `translate(${x}px, ${y}px) translate(-50%, -50%) ${transform}`,
  }));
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
  const roadX = right - (cell * SHUTTLE_PARKING_ROAD_BAND_CELLS) / 2;
  const parked = getOpenCarSize({
    width: bay.width - SHUTTLE_PARKING_BAY_PADDING_PX.x * 2,
    height: bay.height - SHUTTLE_PARKING_BAY_PADDING_PX.y * 2,
  });
  // 待機枠では必ず右を向く。
  const arrival: Stop = {
    x: bay.x,
    y: bay.y,
    transform: horizontal
      ? `rotate(0deg) scale(${parked.length / width}, ${parked.width / height})`
      : `rotate(90deg) scale(${parked.width / width}, ${parked.length / height})`,
  };
  const stops: Stop[] =
    side === "right"
      ? [
          { ...start, transform: "rotate(0deg) scale(1, 1)" },
          { x: roadX, y: start.y, transform: "rotate(0deg) scale(1, 1)" },
          { x: roadX, y: roadY, transform: "rotate(-90deg) scale(1, 1)" },
          { x: bay.x, y: roadY, transform: "rotate(-90deg) scale(1, 1)" },
          arrival,
        ]
      : [
          { ...start, transform: "rotate(0deg) scale(1, 1)" },
          { x: start.x, y: roadY, transform: "rotate(0deg) scale(1, 1)" },
          {
            x: bay.x,
            y: roadY,
            transform: `rotate(${bay.x > start.x ? 90 : 0}deg) scale(1, 1)`,
          },
          arrival,
        ];
  return {
    size: { ...start, width, height },
    keyframes: createRouteKeyframes(stops),
  };
}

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
  // 列を離れた乗客の頭は小さい跡に変わっているので、頭のあった場所を枠から求める。
  const slot = measure(scene, passenger);
  const head = {
    x: slot.x,
    y: slot.y - slot.height / 2 + slot.width / 2,
    size: slot.width,
  };
  const bay = measure(scene, bayElement);
  // 車は左へ詰める動きの途中のことがあるので、着く先は動かない枠から求める。
  const carBox = measure(scene, car);
  const seatBox = measure(scene, seat);
  const to = {
    x: bay.x + seatBox.x - carBox.x,
    y: bay.y + seatBox.y - carBox.y,
  };
  const size = Math.min(seatBox.width, seatBox.height);
  return {
    size: { ...head, width: size, height: size },
    keyframes: createRouteKeyframes([
      {
        x: head.x,
        y: head.y,
        transform: `scale(${head.size / size})`,
      },
      { ...to, transform: "scale(1)" },
    ]),
  };
}

/** 車が道路を通って待機枠へ入る動きと、乗客が列から席へ移る動きを、場面全体に重ねて描く。 */
export function ShuttleParkingTraffic({
  lot,
  passengers,
  side,
  motion,
  startedAt,
}: ShuttleParkingTrafficProps) {
  const travellerRef = useRef<HTMLSpanElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 1つの動きにつき1度だけ動かす。別の動きは key で作り直す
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
      duration: motion.durationMs,
      easing: MOTION_EASING.standard,
      fill: "forwards",
    });
    animation.currentTime = Math.max(
      0,
      Date.now() - startedAt - motion.startMs,
    );
    return () => animation.cancel();
  }, []);

  const paint =
    shuttleParkingColorPaints[
      motion.type === "driving"
        ? lot.cars[motion.carId]!.color
        : passengers[motion.passengerIndex]!
    ];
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
            roof={{ type: "closed" }}
          />
        ) : (
          <svg viewBox="0 0 20 20" className="block size-full overflow-visible">
            <circle
              cx="10"
              cy="10"
              r="9"
              fill={paint.light}
              stroke="#ffffff"
              strokeWidth="2.5"
            />
          </svg>
        )}
      </span>
    </span>
  );
}
