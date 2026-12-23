import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from "react";
import { SHUTTLE_PARKING_DEPART_MS } from "@/games/shuttle-parking/play/exit-timeline";
import type {
  ShuttleParkingCar,
  ShuttleParkingCarId,
} from "@/games/shuttle-parking/puzzle/lot";
import type { ShuttleParkingWaitingCar } from "@/games/shuttle-parking/puzzle/rules";
import { ShuttleParkingCarBody } from "@/games/shuttle-parking/ui/board/ShuttleParkingCarBody";
import { shuttleParkingColorNames } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";
import "@/games/shuttle-parking/ui/board/shuttle-parking-board.css";

type ShuttleParkingBaysProps = {
  cars: readonly ShuttleParkingCar[];
  bayCount: number;
  waitingCars: readonly ShuttleParkingWaitingCar[];
  departingCarId: ShuttleParkingCarId | null;
  /** 待機枠の左に並べる。 */
  leadingAction?: ReactNode;
  /** すぐ手詰まりになるので出せない操作ごとに変え、変わるたびに次の空き枠へ言葉を出す。 */
  deadEndNoticeKey: number | null;
};

/** 狭い画面でも隣の車を隠さないよう、枠の幅に収まる2行にする。 */
const DEAD_END_NOTICE_LABEL = "入れると\n手詰まり";

function describeWaitingCar(
  car: ShuttleParkingCar,
  seatedCount: number,
): string {
  return `${shuttleParkingColorNames[car.color]}の車 ${car.capacity}席中${seatedCount}人`;
}

const slideMs = 200;

/** 枠の中で、車の周りに空ける幅。走ってきた車を同じ大きさで着かせるためにも使う。 */
export const SHUTTLE_PARKING_BAY_PADDING_PX = { x: 6, y: 6 } as const;

export function ShuttleParkingBays({
  cars,
  bayCount,
  waitingCars,
  departingCarId,
  leadingAction,
  deadEndNoticeKey,
}: ShuttleParkingBaysProps) {
  const carElements = useRef(new Map<ShuttleParkingCarId, HTMLElement>());
  const listRef = useRef<HTMLUListElement>(null);
  const lastLefts = useRef(new Map<ShuttleParkingCarId, number>());
  const lastListWidth = useRef<number | null>(null);

  // 車が出発すると残った車を左へ詰めて動かし、どの車が残ったかを目で追えるようにする。
  useLayoutEffect(() => {
    const lefts = new Map<ShuttleParkingCarId, number>();
    // 画面の大きさが変わって枠ごと動いたときは、詰める動きにしない。
    const listWidth = listRef.current?.offsetWidth ?? null;
    const resized = listWidth !== lastListWidth.current;
    lastListWidth.current = listWidth;
    for (const [carId, element] of carElements.current) {
      // 動きの途中に描き直しても出直さないよう、変形を含まない位置で比べる。
      const left = element.offsetLeft;
      lefts.set(carId, left);
      const previous = lastLefts.current.get(carId);
      if (
        previous !== undefined &&
        previous !== left &&
        !resized &&
        typeof element.animate === "function" &&
        !prefersReducedMotion()
      ) {
        element.animate(
          [
            { transform: `translateX(${previous - left}px)` },
            { transform: "translateX(0)" },
          ],
          { duration: slideMs, easing: MOTION_EASING.standard },
        );
      }
    }
    lastLefts.current = lefts;
  });

  const columns: CSSProperties = {
    gridTemplateColumns: `repeat(${bayCount}, minmax(0, 1fr))`,
  };
  return (
    <div className="flex items-end gap-2">
      {/* 車道の外の歩道に置き、待機枠の1つに見えないようにする。 */}
      {leadingAction ? (
        <div className="relative z-2 mb-1.5 flex">{leadingAction}</div>
      ) : null}
      <div className="relative min-w-0 flex-1 px-1.5 pt-3 pb-1">
        <div
          aria-hidden="true"
          className="shuttle-parking-stop-curb absolute inset-x-0 top-0 -bottom-[3px]"
        />
        <div
          aria-hidden="true"
          className="shuttle-parking-stop absolute inset-x-0 top-0 -bottom-[3px] z-2"
        />
        {/* 出発する車が、下に続く駐車場に隠れないようにする。 */}
        <div className="relative z-3 font-sans">
          <div aria-hidden="true" className="grid gap-1.5" style={columns}>
            {Array.from({ length: bayCount }, (_, index) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: 位置そのものが枠を表す
                key={index}
                data-bay={index}
                className="relative h-12 rounded-[3px] border-2 border-white/75"
              >
                {deadEndNoticeKey !== null && index === waitingCars.length ? (
                  <span
                    key={deadEndNoticeKey}
                    data-dead-end-notice
                    className="shuttle-parking-dead-end-notice absolute inset-0 flex items-center justify-center whitespace-pre-line bg-white text-center font-bold text-[11px] text-[#22262a] leading-tight"
                  >
                    {DEAD_END_NOTICE_LABEL}
                  </span>
                ) : null}
              </span>
            ))}
          </div>
          <ul
            ref={listRef}
            aria-label={`待機枠 ${bayCount}か所中${waitingCars.length}台`}
            className="absolute inset-0 grid grid-rows-1 gap-1.5"
            style={columns}
          >
            {waitingCars.map(({ carId, seatedCount }) => (
              <li
                key={carId}
                ref={(element) => {
                  if (element) carElements.current.set(carId, element);
                  else carElements.current.delete(carId);
                }}
                data-car-id={carId}
                className={cn(
                  "min-h-0",
                  carId === departingCarId && "shuttle-parking-departing-car",
                )}
                style={
                  {
                    "--depart-ms": `${SHUTTLE_PARKING_DEPART_MS}ms`,
                  } as CSSProperties
                }
              >
                <ShuttleParkingCarBody
                  car={cars[carId]!}
                  front="right"
                  roof={{ type: "open", seatedCount }}
                  label={describeWaitingCar(cars[carId]!, seatedCount)}
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
