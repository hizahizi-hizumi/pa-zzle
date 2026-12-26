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
import {
  getCarBorderRadius,
  ShuttleParkingCarBody,
} from "@/games/shuttle-parking/ui/board/ShuttleParkingCarBody";
import { ShuttleParkingClearCrowd } from "@/games/shuttle-parking/ui/board/ShuttleParkingLot/ShuttleParkingClearCrowd";
import { shuttleParkingColorNames } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";
import { playRejectionShake, prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type ShuttleParkingLotProps = {
  lot: ShuttleParkingLotDefinition;
  passengers: readonly ShuttleParkingColor[];
  parkedCarIds: readonly ShuttleParkingCarId[];
  operation: ShuttleParkingOperation | null;
  interactionDisabled: boolean;
  cleared: boolean;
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

const blockedShakeKeyframes = {
  horizontal: [
    { transform: "translateX(0)" },
    { transform: "translateX(-5%)" },
    { transform: "translateX(5%)" },
    { transform: "translateX(0)" },
  ],
  vertical: [
    { transform: "translateY(0)" },
    { transform: "translateY(-5%)" },
    { transform: "translateY(5%)" },
    { transform: "translateY(0)" },
  ],
} as const;

const BLOCKER_FLASH_MS = 1300;

/** どの色の車でも、混んだ盤面でも見えるよう、車の縁の内側に太い線を付け、隣の車より手前に出す。 */
function createBlockerKeyframes(element: HTMLElement): {
  flash: Keyframe[];
  still: Keyframe[];
} {
  // 小さいマスで隣の車の席を隠さないよう、縁の太さを車の幅に合わせる。
  const width = Math.min(element.offsetWidth, element.offsetHeight);
  const line = width * 0.09;
  const on = {
    boxShadow: `inset 0 0 0 ${line}px var(--play-wrong)`,
    transform: "scale(1.06)",
    zIndex: 2,
  };
  const dim = {
    ...on,
    boxShadow: `inset 0 0 0 ${line}px color-mix(in oklab, var(--play-wrong) 30%, transparent)`,
    transform: "scale(1)",
  };
  const off = {
    ...dim,
    boxShadow: "none",
  };
  const still = {
    boxShadow: on.boxShadow,
    zIndex: 2,
  };
  return {
    flash: [
      off,
      { ...on, offset: 0.12 },
      { ...dim, offset: 0.3 },
      { ...on, offset: 0.45 },
      { ...dim, offset: 0.62 },
      { ...on, offset: 0.78 },
      off,
    ],
    still: [still, still],
  };
}

const BLOCKED_BUMP_CELLS = 0.3;

function createBlockedBumpKeyframes(
  car: ShuttleParkingCar,
  front: ShuttleParkingSide,
): Keyframe[] {
  const ratio = `${((BLOCKED_BUMP_CELLS / car.capacity) * 100).toFixed(2)}%`;
  const toward = {
    top: `translateY(-${ratio})`,
    bottom: `translateY(${ratio})`,
    left: `translateX(-${ratio})`,
    right: `translateX(${ratio})`,
  }[front];
  return [
    { transform: "none", easing: "cubic-bezier(0.3, 0, 0.6, 1)" },
    { transform: toward, offset: 0.4, easing: "ease-out" },
    { transform: "none" },
  ];
}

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
  interactionDisabled,
  cleared,
  renderCarOverlay,
  onExitCar,
}: ShuttleParkingLotProps) {
  const { getTapHandlers } = useTouchTap();
  // 描き直しや開き直しで、同じ操作の揺れを繰り返さない。
  const shownOperationIdRef = useRef(operation?.id ?? null);
  const blockerFlashesRef = useRef<Animation[]>([]);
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
    // 前に押した車を塞ぐ車と見分けられるよう、前の点滅を止める。
    for (const flash of blockerFlashesRef.current) flash.cancel();
    blockerFlashesRef.current = [];
    if (operation.type !== "blocked") return;
    const car = lot.cars[operation.carId];
    if (!car) return;
    const element = carRefs.current.get(operation.carId);
    if (operation.reason !== "path-blocked") {
      playRejectionShake(element, [...blockedShakeKeyframes[car.orientation]], {
        durationMs: 240,
        easing: "ease-in-out",
      });
      return;
    }
    playRejectionShake(
      element,
      createBlockedBumpKeyframes(car, findFront(lot, car)),
      {
        durationMs: 300,
        easing: "linear",
      },
    );
    for (const blockerId of operation.blockerIds) {
      const blocker = carRefs.current.get(blockerId);
      if (typeof blocker?.animate !== "function") continue;
      const keyframes = createBlockerKeyframes(blocker);
      blockerFlashesRef.current.push(
        prefersReducedMotion()
          ? blocker.animate(keyframes.still, BLOCKER_FLASH_MS)
          : blocker.animate(keyframes.flash, {
              duration: BLOCKER_FLASH_MS,
              easing: "linear",
              delay: 100,
            }),
      );
    }
  }, [operation, lot]);

  return (
    <div
      className={cn(
        "border-play-wall",
        SHUTTLE_PARKING_SIDES.filter(
          (side) => !lot.openSides.includes(side),
        ).map((side) => wallClassNames[side]),
      )}
    >
      <div
        role="group"
        data-lot=""
        aria-label={`${SHUTTLE_PARKING_DISPLAY_NAME}の駐車場`}
        className="relative aspect-square w-full touch-manipulation select-none font-sans"
      >
        <ShuttleParkingClearCrowd passengers={passengers} shown={cleared} />
        {readingOrder.map((carId) => {
          const car = lot.cars[carId]!;
          if (!parkedCarIds.includes(carId)) return null;
          const front = findFront(lot, car);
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
