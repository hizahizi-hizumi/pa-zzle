import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { useTouchTap } from "@/components/touch-tap";
import { SHUTTLE_PARKING_DISPLAY_NAME } from "@/games/shuttle-parking/display-name";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import {
  listShuttleParkingCarExitSides,
  SHUTTLE_PARKING_SIDES,
  type ShuttleParkingCar,
  type ShuttleParkingCarId,
  type ShuttleParkingColor,
  type ShuttleParkingLot as ShuttleParkingLotDefinition,
  type ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import { getCarBorderRadius } from "@/games/shuttle-parking/ui/board/car-body-shape";
import { ShuttleParkingCarBody } from "@/games/shuttle-parking/ui/board/ShuttleParkingCarBody";
import { ShuttleParkingClearCrowd } from "@/games/shuttle-parking/ui/board/ShuttleParkingLot/ShuttleParkingClearCrowd";
import { ShuttleParkingVacatedMark } from "@/games/shuttle-parking/ui/board/ShuttleParkingLot/ShuttleParkingVacatedMark";
import { shuttleParkingColorNames } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";
import type { ShuttleParkingArrival } from "@/games/shuttle-parking/ui/board/use-arrival";
import { playRefusalNudge } from "@/lib/motion";
import { cn } from "@/lib/utils";

type ShuttleParkingLotProps = {
  lot: ShuttleParkingLotDefinition;
  passengers: readonly ShuttleParkingColor[];
  parkedCarIds: readonly ShuttleParkingCarId[];
  operation: ShuttleParkingOperation | null;
  arrival: ShuttleParkingArrival | null;
  interactionDisabled: boolean;
  renderCarOverlay?: (carId: ShuttleParkingCarId) => ReactNode;
  onExitCar: (carId: ShuttleParkingCarId) => void;
};

function toPercent(cells: number, size: number): string {
  return `${((cells / size) * 100).toFixed(4)}%`;
}

function getCarBox(
  car: ShuttleParkingCar,
  front: ShuttleParkingSide,
  size: number,
): CSSProperties {
  const columns = car.orientation === "horizontal" ? car.capacity : 1;
  const rows = car.orientation === "vertical" ? car.capacity : 1;
  return {
    left: toPercent(car.column, size),
    top: toPercent(car.row, size),
    width: toPercent(columns, size),
    height: toPercent(rows, size),
    borderRadius: getCarBorderRadius(front, { columns, rows }),
  };
}

function findFront(
  lot: ShuttleParkingLotDefinition,
  car: ShuttleParkingCar,
): ShuttleParkingSide {
  return listShuttleParkingCarExitSides(lot, car)[0]!;
}

function describeCar(
  car: ShuttleParkingCar,
  front: ShuttleParkingSide,
): string {
  const direction = { top: "上", right: "右", bottom: "下", left: "左" }[front];
  return `${shuttleParkingColorNames[car.color]}の${car.capacity}人乗りの車 ${direction}向き`;
}

const BLOCKER_MARK_MS = 1300;

/** どの色の車でも、混んだ盤面でも見えるよう、車の縁の内側に太い線を付け、隣の車より手前に出す。 */
function markBlocker(element: HTMLElement): Animation {
  // 小さいマスで隣の車の席を隠さないよう、縁の太さを車の幅に合わせる。
  const line = Math.min(element.offsetWidth, element.offsetHeight) * 0.09;
  const marked = {
    boxShadow: `inset 0 0 0 ${line}px var(--play-wrong)`,
    zIndex: 2,
  };
  return element.animate([marked, marked], BLOCKER_MARK_MS);
}

const frontVectors = {
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
} as const satisfies Record<ShuttleParkingSide, { x: number; y: number }>;

/** 車が出られる辺が開いて見えるよう、出られない辺にだけ引く壁と、車との間。 */
const wallClassNames = {
  top: "border-t-(length:--border-width-play-barrier) pt-[3px]",
  right: "border-r-(length:--border-width-play-barrier) pr-[3px]",
  bottom: "border-b-(length:--border-width-play-barrier) pb-[3px]",
  left: "border-l-(length:--border-width-play-barrier) pl-[3px]",
} as const satisfies Record<ShuttleParkingSide, string>;

export function ShuttleParkingLot({
  lot,
  passengers,
  parkedCarIds,
  operation,
  arrival,
  interactionDisabled,
  renderCarOverlay,
  onExitCar,
}: ShuttleParkingLotProps) {
  const { getTapHandlers } = useTouchTap();
  // 描き直しや開き直しで、同じ操作の動きを繰り返さない。
  const shownOperationIdRef = useRef(operation?.id ?? null);
  const blockerMarksRef = useRef<Animation[]>([]);
  const carRefs = useRef(new Map<ShuttleParkingCarId, HTMLElement>());
  // Tab で盤面を左上から行ごとに進めるようにする。
  const readingOrder = lot.cars
    .map((_, carId) => carId)
    .sort(
      (a, b) =>
        lot.cars[a]!.row - lot.cars[b]!.row ||
        lot.cars[a]!.column - lot.cars[b]!.column,
    );

  useEffect(() => {
    const shownOperationId = shownOperationIdRef.current;
    shownOperationIdRef.current = operation?.id ?? null;
    if (operation === null || operation.id === shownOperationId) return;
    // 前に押した車を塞ぐ車と見分けられるよう、前の印を消す。
    for (const mark of blockerMarksRef.current) mark.cancel();
    blockerMarksRef.current = [];
    if (operation.type !== "blocked") return;
    const car = lot.cars[operation.carId];
    if (!car) return;
    playRefusalNudge(carRefs.current.get(operation.carId), {
      toward: frontVectors[findFront(lot, car)],
    });
    if (operation.reason !== "path-blocked") return;
    for (const blockerId of operation.blockerIds) {
      const blocker = carRefs.current.get(blockerId);
      if (typeof blocker?.animate !== "function") continue;
      blockerMarksRef.current.push(markBlocker(blocker));
    }
  }, [operation, lot]);

  return (
    <div
      data-clear-wall=""
      className={cn(
        "border-play-line group-data-cleared/clear:border-transparent",
        SHUTTLE_PARKING_SIDES.filter(
          (side) => !lot.openSides.includes(side),
        ).map((side) => wallClassNames[side]),
      )}
    >
      <div
        role="group"
        aria-label={`${SHUTTLE_PARKING_DISPLAY_NAME}の駐車場`}
        className="relative aspect-square w-full touch-manipulation select-none font-sans"
      >
        <ShuttleParkingClearCrowd passengers={passengers} />
        {readingOrder.map((carId) => {
          const car = lot.cars[carId]!;
          const front = findFront(lot, car);
          if (!parkedCarIds.includes(carId)) {
            return carId === arrival?.carId ? (
              <span
                key={carId}
                className="pointer-events-none absolute"
                style={getCarBox(car, front, lot.size)}
              >
                <ShuttleParkingVacatedMark
                  car={car}
                  front={front}
                  shownMs={arrival.shownMs}
                />
              </span>
            ) : null;
          }
          return (
            <button
              key={carId}
              ref={(element) => {
                if (element) carRefs.current.set(carId, element);
                else carRefs.current.delete(carId);
              }}
              type="button"
              data-car-id={carId}
              aria-label={describeCar(car, front)}
              disabled={interactionDisabled}
              className="absolute flex cursor-pointer items-center justify-center outline-2 outline-transparent outline-offset-[-1px] focus-visible:z-1 focus-visible:outline-ring enabled:active:z-1 enabled:active:outline-play-given enabled:active:brightness-115 disabled:cursor-default"
              style={getCarBox(car, front, lot.size)}
              {...getTapHandlers(() => onExitCar(carId))}
            >
              <ShuttleParkingCarBody
                car={car}
                front={front}
                place={{ type: "lot" }}
              />
              {renderCarOverlay?.(carId)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
