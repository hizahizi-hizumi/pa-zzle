import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { useTouchTap } from "@/components/touch-tap";
import { SHUTTLE_PARKING_DISPLAY_NAME } from "@/games/shuttle-parking/display-name";
import { SHUTTLE_PARKING_EXIT_MS } from "@/games/shuttle-parking/play/exit-timeline";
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
import { shuttleParkingColorNames } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";
import { playRejectionShake, prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";
import "@/games/shuttle-parking/ui/board/shuttle-parking-board.css";

type ShuttleParkingLotProps = {
  lot: ShuttleParkingLotDefinition;
  parkedCarIds: readonly ShuttleParkingCarId[];
  operation: ShuttleParkingOperation | null;
  interactionDisabled: boolean;
  /** 車の上に重ねる物（チュートリアルの印・遊び方の押す所の手がかり）。受け取らないときは本番と同じに描く。 */
  renderCarOverlay?: (carId: ShuttleParkingCarId) => ReactNode;
  onExitCar: (carId: ShuttleParkingCarId) => void;
};

/** 駐車場の外周に、出口の道路か壁を描く半マスの帯を取る。 */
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

/** 出ていく車が、出口の道路の外まで走り抜ける移動。車自身の大きさに対する割合で返す。 */
function getExitTranslation(
  lot: ShuttleParkingLotDefinition,
  car: ShuttleParkingCar,
  side: ShuttleParkingSide,
): { x: string; y: string } {
  const length = car.capacity;
  const beyond = roadBandCells + length;
  const cells = {
    top: car.row + beyond,
    bottom: lot.size - car.row - length + beyond,
    left: car.column + beyond,
    right: lot.size - car.column - length + beyond,
  }[side];
  const ratio = `${((cells / length) * 100).toFixed(2)}%`;
  const negative = `-${ratio}`;
  switch (side) {
    case "top":
      return { x: "0%", y: negative };
    case "bottom":
      return { x: "0%", y: ratio };
    case "left":
      return { x: negative, y: "0%" };
    case "right":
      return { x: ratio, y: "0%" };
  }
}

function findFront(
  lot: ShuttleParkingLotDefinition,
  car: ShuttleParkingCar,
): ShuttleParkingSide {
  return (
    listShuttleParkingCarExitSides(lot, car)[0] ??
    (car.orientation === "vertical" ? "top" : "right")
  );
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

/**
 * 塞いでいる車の縁を3回光らせ、少し明るく大きくする。押した車のぶつかる動きより長く残し、どの車が塞いでいるかを読ませる。
 * 明るい地面の上でも、11×11 の混んだ盤面でも見えるよう、白い縁の外に黒い太い縁を重ね、隣の車より手前に出して縁を隠させない。
 * 罠の車の輪（車の枠の内側に残る）とは、外側に出て消える形で分ける。
 */
const BLOCKER_HALO = "0 0 0 6px rgb(17 17 17)";
const BLOCKER_HALO_DIM = "0 0 0 6px rgb(17 17 17 / 0.3)";
const BLOCKER_FLASH_MS = 1300;
const blockerOn = {
  outlineColor: "rgb(255 255 255 / 1)",
  outlineWidth: "3px",
  boxShadow: BLOCKER_HALO,
  filter: "brightness(1.25)",
  transform: "scale(1.06)",
  zIndex: 2,
};
const blockerDim = {
  outlineColor: "rgb(255 255 255 / 0.3)",
  outlineWidth: "3px",
  boxShadow: BLOCKER_HALO_DIM,
  filter: "none",
  transform: "scale(1)",
  zIndex: 2,
};
const blockerOff = {
  outlineColor: "rgb(255 255 255 / 0)",
  outlineWidth: "2px",
  boxShadow: "none",
  filter: "none",
  transform: "scale(1)",
  zIndex: 2,
};
const blockerFlashKeyframes = [
  blockerOff,
  { ...blockerOn, offset: 0.12 },
  { ...blockerDim, offset: 0.3 },
  { ...blockerOn, offset: 0.45 },
  { ...blockerDim, offset: 0.62 },
  { ...blockerOn, offset: 0.78 },
  blockerOff,
];

/** 動きを減らす設定では、塞いでいる車に点滅しない白い縁と黒い縁を同じ長さだけ出し、原因を動かさずに見せる。 */
const staticOutlineKeyframes = [
  { outline: "3px solid rgb(255 255 255)", boxShadow: BLOCKER_HALO, zIndex: 2 },
  { outline: "3px solid rgb(255 255 255)", boxShadow: BLOCKER_HALO, zIndex: 2 },
];

/**
 * 車の姿とマスの枠の間の隙間。隙間が大きいと、縦の車がどの段まで、横の車がどの列まで掛かっているかを等倍で読み違えるので、
 * 盤面の大きさによらず隙間を詰めて、車の端をマスの線に寄せる。
 */
const CAR_INSET = "1.5px";

/** 進路を塞がれた車が前へ出ようとして、塞いでいる車にぶつかって戻る動き。 */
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

/**
 * 駐車場。開いた辺は出口の道路として矢印で、閉じた辺は壁として描く。車は前の端に進む向きの矢印を付ける。
 * 押す範囲は車の占めるマス全体。出た車は、待機枠へ移る間だけ出口へ走り抜ける姿で残す。
 * 進路を塞がれた車を押すと、その車が前へ出ようとしてぶつかって戻り、塞いでいる車の縁を白と暗い縁で2回光らせる。
 * 待機枠が満杯で出せない車を押すと、その車を揺らす。動きを減らす設定では、塞いでいる車に点滅しない縁だけを出す。
 * 罠の前へ戻した後は、次に車を押すまで、罠の車の縁の内側に黒い輪を出す。輪は車の枠の中に収め、隣の車の数字を隠さない。
 */
export function ShuttleParkingLot({
  lot,
  parkedCarIds,
  operation,
  interactionDisabled,
  renderCarOverlay,
  onExitCar,
}: ShuttleParkingLotProps) {
  const { getTapHandlers } = useTouchTap();
  const carRefs = useRef(new Map<ShuttleParkingCarId, HTMLElement>());
  const band = toPercent(roadBandCells, lot.size);
  const exitingCar =
    operation?.type === "exited" ? lot.cars[operation.carId] : undefined;
  const trapCarId = operation?.type === "rewound" ? operation.trapCarId : null;
  const readingOrder = lot.cars
    .map((_, carId) => carId)
    .sort(
      (a, b) =>
        lot.cars[a]!.row - lot.cars[b]!.row ||
        lot.cars[a]!.column - lot.cars[b]!.column,
    );

  useEffect(() => {
    if (operation?.type !== "blocked") return;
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
      if (prefersReducedMotion()) {
        blocker?.animate?.(staticOutlineKeyframes, BLOCKER_FLASH_MS);
        continue;
      }
      playRejectionShake(
        carRefs.current.get(blockerId),
        blockerFlashKeyframes,
        { durationMs: BLOCKER_FLASH_MS, easing: "linear", delayMs: 100 },
      );
    }
  }, [operation, lot]);

  return (
    <div
      role="group"
      aria-label={`${SHUTTLE_PARKING_DISPLAY_NAME}の駐車場`}
      className="relative aspect-square w-full touch-manipulation select-none overflow-hidden rounded-lg bg-[#3f4347] dark:bg-[#2c2f33]"
      style={{ "--band": band } as CSSProperties}
    >
      {SHUTTLE_PARKING_SIDES.filter((side) => lot.openSides.includes(side)).map(
        (side) => (
          <div
            key={side}
            data-exit-side={side}
            aria-hidden="true"
            className={cn(
              "absolute flex items-center justify-around bg-[#5b6066] dark:bg-[#454a50]",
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
                  "size-[38%] max-h-3 max-w-3 fill-white/75",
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
      <div
        aria-hidden="true"
        className="absolute bg-[#dcd8cf] dark:bg-[#4b4943]"
        style={{
          inset: band,
          backgroundImage:
            "linear-gradient(to right, rgb(0 0 0 / 0.2) 1px, transparent 1px), linear-gradient(to bottom, rgb(0 0 0 / 0.2) 1px, transparent 1px)",
          backgroundSize: `${100 / lot.size}% ${100 / lot.size}%`,
        }}
      />
      {/* Tab で盤面を左上から行ごとに進めるよう、車の左上のマスの順に並べる。 */}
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
            aria-label={`${describeCar(car, front)}${carId === trapCarId ? "、罠になった車" : ""}`}
            disabled={interactionDisabled}
            className="absolute flex cursor-pointer items-center justify-center rounded-[0.5rem] outline-2 outline-transparent outline-offset-[-1px] focus-visible:outline-ring disabled:cursor-default"
            style={{
              ...getCarBox(car, lot.size),
              padding: CAR_INSET,
            }}
            {...getTapHandlers(() => onExitCar(carId))}
          >
            <ShuttleParkingCarBody
              car={car}
              orientation={car.orientation}
              front={front}
              seatedCount={0}
              showCapacity
            />
            {renderCarOverlay?.(carId)}
            {carId === trapCarId && operation && (
              <span
                key={operation.id}
                aria-hidden="true"
                data-trap-car-ring
                className="shuttle-parking-trap-ring pointer-events-none absolute inset-0 rounded-[0.5rem]"
              />
            )}
          </button>
        );
      })}
      {exitingCar && operation?.type === "exited" ? (
        <span
          key={operation.id}
          aria-hidden="true"
          className="shuttle-parking-exiting-car pointer-events-none absolute"
          style={
            {
              ...getCarBox(exitingCar, lot.size),
              padding: CAR_INSET,
              "--exit-x": getExitTranslation(lot, exitingCar, operation.side).x,
              "--exit-y": getExitTranslation(lot, exitingCar, operation.side).y,
              "--exit-ms": `${SHUTTLE_PARKING_EXIT_MS}ms`,
            } as CSSProperties
          }
        >
          <ShuttleParkingCarBody
            car={exitingCar}
            orientation={exitingCar.orientation}
            front={operation.side}
            seatedCount={0}
            showCapacity
          />
        </span>
      ) : null}
    </div>
  );
}
