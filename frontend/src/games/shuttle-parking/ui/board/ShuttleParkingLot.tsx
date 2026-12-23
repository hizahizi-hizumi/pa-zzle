import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { useTouchTap } from "@/components/touch-tap";
import { SHUTTLE_PARKING_DISPLAY_NAME } from "@/games/shuttle-parking/display-name";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import {
  listShuttleParkingCarExitSides,
  SHUTTLE_PARKING_SIDES,
  type ShuttleParkingCar,
  type ShuttleParkingCarId,
  type ShuttleParkingLot as ShuttleParkingLotDefinition,
  type ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import { ShuttleParkingCarBody } from "@/games/shuttle-parking/ui/board/ShuttleParkingCarBody";
import { ShuttleParkingClearLights } from "@/games/shuttle-parking/ui/board/ShuttleParkingLot/ShuttleParkingClearLights";
import { ShuttleParkingFloor } from "@/games/shuttle-parking/ui/board/ShuttleParkingLot/ShuttleParkingFloor";
import {
  shuttleParkingColorNames,
  shuttleParkingColorPaints,
} from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";
import { playRejectionShake, prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";
import "@/games/shuttle-parking/ui/board/shuttle-parking-board.css";

type ShuttleParkingLotProps = {
  lot: ShuttleParkingLotDefinition;
  parkedCarIds: readonly ShuttleParkingCarId[];
  operation: ShuttleParkingOperation | null;
  interactionDisabled: boolean;
  renderCarOverlay?: (carId: ShuttleParkingCarId) => ReactNode;
  onExitCar: (carId: ShuttleParkingCarId) => void;
};

/** 駐車場の外周に取る帯の幅。出口の側は道路を描き、ほかの側は空ける。 */
export const SHUTTLE_PARKING_ROAD_BAND_CELLS = 0.5;
const roadBandCells = SHUTTLE_PARKING_ROAD_BAND_CELLS;

function toPercent(cells: number, size: number): string {
  return `${((cells / (size + roadBandCells * 2)) * 100).toFixed(4)}%`;
}

function getCarBox(car: ShuttleParkingCar, size: number): CSSProperties {
  const columns = car.orientation === "horizontal" ? car.capacity : 1;
  const rows = car.orientation === "vertical" ? car.capacity : 1;
  return {
    left: toPercent(roadBandCells + car.column, size),
    top: toPercent(roadBandCells + car.row, size),
    width: toPercent(columns, size),
    height: toPercent(rows, size),
  };
}

const sideBandClassNames = {
  top: "inset-x-(--band) top-0 h-(--band)",
  right: "inset-y-(--band) right-0 w-(--band)",
  bottom: "inset-x-(--band) bottom-0 h-(--band)",
  left: "inset-y-(--band) left-0 w-(--band)",
} as const satisfies Record<ShuttleParkingSide, string>;

const exitArrowRotations = {
  top: "rotate-0",
  right: "rotate-90",
  bottom: "rotate-180",
  left: "-rotate-90",
} as const satisfies Record<ShuttleParkingSide, string>;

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

/** どの色の車でも、混んだ盤面でも見えるよう、白い縁の外に黒い太い縁を重ね、隣の車より手前に出す。 */
function createBlockerKeyframes(element: HTMLElement): {
  flash: Keyframe[];
  still: Keyframe[];
} {
  // 小さいマスで隣の車の数字を隠さないよう、縁の太さを車の幅に合わせる。
  const width = Math.min(element.offsetWidth, element.offsetHeight);
  const line = Math.min(3, Math.max(2, width * 0.08));
  const halo = line * 2;
  const on = {
    outlineColor: "rgb(255 255 255 / 1)",
    outlineWidth: `${line}px`,
    boxShadow: `0 0 0 ${halo}px rgb(17 17 17)`,
    filter: "brightness(1.25)",
    transform: "scale(1.06)",
    zIndex: 2,
  };
  const dim = {
    ...on,
    outlineColor: "rgb(255 255 255 / 0.3)",
    boxShadow: `0 0 0 ${halo}px rgb(17 17 17 / 0.3)`,
    filter: "none",
    transform: "scale(1)",
  };
  const off = {
    ...dim,
    outlineColor: "rgb(255 255 255 / 0)",
    boxShadow: "none",
  };
  const still = {
    outline: `${line}px solid rgb(255 255 255)`,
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

export function ShuttleParkingLot({
  lot,
  parkedCarIds,
  operation,
  interactionDisabled,
  renderCarOverlay,
  onExitCar,
}: ShuttleParkingLotProps) {
  const { getTapHandlers } = useTouchTap();
  // 描き直しや開き直しで、同じ操作の揺れを繰り返さない。
  const shownOperationIdRef = useRef(operation?.id ?? null);
  const blockerFlashesRef = useRef<Animation[]>([]);
  const carRefs = useRef(new Map<ShuttleParkingCarId, HTMLElement>());
  const band = toPercent(roadBandCells, lot.size);
  const clearLightFills = [...new Set(lot.cars.map(({ color }) => color))].map(
    (color) => shuttleParkingColorPaints[color].light,
  );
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
      role="group"
      data-lot=""
      aria-label={`${SHUTTLE_PARKING_DISPLAY_NAME}の駐車場`}
      className="relative aspect-square w-full touch-manipulation select-none font-sans"
      style={{ "--band": band } as CSSProperties}
    >
      <div
        aria-hidden="true"
        className="shuttle-parking-asphalt absolute rounded-b-md"
        style={{
          top: lot.openSides.includes("top") ? 0 : band,
          right: lot.openSides.includes("right") ? 0 : band,
          bottom: lot.openSides.includes("bottom") ? 0 : band,
          left: lot.openSides.includes("left") ? 0 : band,
        }}
      />
      {SHUTTLE_PARKING_SIDES.filter((side) => lot.openSides.includes(side)).map(
        (side) => (
          <div
            key={side}
            aria-hidden="true"
            className={cn(
              "absolute flex items-center justify-around",
              sideBandClassNames[side],
              (side === "left" || side === "right") && "flex-col",
            )}
          >
            {Array.from({ length: lot.size }, (_, index) => (
              <svg
                // biome-ignore lint/suspicious/noArrayIndexKey: 印は位置で決まる
                key={index}
                viewBox="0 0 10 10"
                className={cn(
                  "max-h-3 max-w-3 fill-white/55",
                  exitArrowRotations[side],
                )}
                style={
                  side === "left" || side === "right"
                    ? { width: "60%", height: "auto" }
                    : { height: "60%", width: "auto" }
                }
              >
                <path d="M5 1.5 9 8H1Z" />
              </svg>
            ))}
          </div>
        ),
      )}
      <div className="absolute" style={{ inset: band }}>
        <ShuttleParkingFloor size={lot.size} />
        <ShuttleParkingClearLights size={lot.size} fills={clearLightFills} />
      </div>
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
            className="absolute flex cursor-pointer items-center justify-center rounded-[0.5rem] outline-2 outline-transparent outline-offset-[-1px] focus-visible:z-1 focus-visible:outline-white enabled:active:z-1 enabled:active:outline-white enabled:active:brightness-115 disabled:cursor-default"
            style={getCarBox(car, lot.size)}
            {...getTapHandlers(() => onExitCar(carId))}
          >
            <ShuttleParkingCarBody
              car={car}
              front={front}
              roof={{ type: "closed" }}
            />
            {renderCarOverlay?.(carId)}
          </button>
        );
      })}
    </div>
  );
}
