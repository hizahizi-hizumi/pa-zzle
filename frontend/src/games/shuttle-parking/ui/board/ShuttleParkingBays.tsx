import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from "react";
import type {
  ShuttleParkingCar,
  ShuttleParkingCarId,
} from "@/games/shuttle-parking/puzzle/lot";
import type { ShuttleParkingWaitingCar } from "@/games/shuttle-parking/puzzle/rules";
import { ShuttleParkingCarBody } from "@/games/shuttle-parking/ui/board/ShuttleParkingCarBody";
import { shuttleParkingColorNames } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";
import type { ShuttleParkingArrival } from "@/games/shuttle-parking/ui/board/use-arrival";
import { prefersReducedMotion } from "@/lib/motion";
import "@/games/shuttle-parking/ui/board/shuttle-parking-board.css";

type ShuttleParkingBaysProps = {
  cars: readonly ShuttleParkingCar[];
  bayCount: number;
  waitingCars: readonly ShuttleParkingWaitingCar[];
  arrival: ShuttleParkingArrival | null;
  /** 待機枠の左に並べる。 */
  leadingAction?: ReactNode;
  /** すぐ手詰まりになる車を押すたびに `key` を変え、入るはずだった枠へ言葉を出す。 */
  deadEndNotice: { key: number; bayIndex: number } | null;
};

/** 出発した車の跡の空きを見せておく長さ。`SHUTTLE_PARKING_NEXT_BOARD_DELAY_MS` より短くし、詰めてから次の人を乗せる。 */
const GAP_SHOWN_MS = 240;

/** 狭い画面でも隣の車を隠さないよう、枠の幅に収まる2行にする。 */
const DEAD_END_NOTICE_LABEL = "入れると\n手詰まり";

function describeWaitingCar(
  car: ShuttleParkingCar,
  seatedCount: number,
): string {
  return `${shuttleParkingColorNames[car.color]}の車 ${car.capacity}席中${seatedCount}人`;
}

export function ShuttleParkingBays({
  cars,
  bayCount,
  waitingCars,
  arrival,
  leadingAction,
  deadEndNotice,
}: ShuttleParkingBaysProps) {
  const carElements = useRef(new Map<ShuttleParkingCarId, HTMLElement>());
  const listRef = useRef<HTMLUListElement>(null);
  const lastLefts = useRef(new Map<ShuttleParkingCarId, number>());
  const lastListWidth = useRef<number | null>(null);
  const gapAnimationsRef = useRef<Animation[]>([]);

  // 車が出発すると空きを見せてから残った車を左へ詰め、どの車が消えたかを分かるようにする。
  useLayoutEffect(() => {
    const lefts = new Map<ShuttleParkingCarId, number>();
    // 画面の大きさが変わって枠ごと動いたのを、詰めたと取り違えない。
    const listWidth = listRef.current?.offsetWidth ?? null;
    const resized = listWidth !== lastListWidth.current;
    lastListWidth.current = listWidth;
    // 空きを見せたまま車が加わると、加わった車が、元の枠に見せている車の下に隠れる。
    const joined = [...carElements.current.keys()].some(
      (carId) => !lastLefts.current.has(carId),
    );
    if (joined) {
      for (const animation of gapAnimationsRef.current) animation.cancel();
      gapAnimationsRef.current = [];
    }
    for (const [carId, element] of carElements.current) {
      // 空きを見せている途中に描き直しても見せ直さないよう、変形を含まない位置で比べる。
      const left = element.offsetLeft;
      lefts.set(carId, left);
      const previous = lastLefts.current.get(carId);
      if (
        previous !== undefined &&
        previous !== left &&
        !resized &&
        !joined &&
        typeof element.animate === "function" &&
        !prefersReducedMotion()
      ) {
        gapAnimationsRef.current.push(
          element.animate(
            [
              { transform: `translateX(${previous - left}px)` },
              { transform: `translateX(${previous - left}px)` },
            ],
            GAP_SHOWN_MS,
          ),
        );
      }
    }
    lastLefts.current = lefts;
  });

  const columns: CSSProperties = {
    gridTemplateColumns: `repeat(${bayCount}, minmax(0, 1fr))`,
  };
  return (
    <div className="mt-px flex items-center gap-play-groups">
      {leadingAction ? (
        <div
          data-clear="vanish"
          className="relative z-2 -my-px flex group-data-cleared/clear:opacity-0"
        >
          {leadingAction}
        </div>
      ) : null}
      <div className="relative z-3 mx-[calc(var(--spacing-play-pieces)/2)] min-w-0 flex-1 font-sans">
        <div
          aria-hidden="true"
          className="grid gap-play-pieces"
          style={columns}
        >
          {Array.from({ length: bayCount }, (_, index) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: 位置そのものが枠を表す
              key={index}
              className="relative h-11.5"
            >
              {deadEndNotice?.bayIndex === index ? (
                <span
                  key={deadEndNotice.key}
                  data-dead-end-notice
                  className="shuttle-parking-dead-end-notice absolute inset-0 flex items-center justify-center whitespace-pre-line bg-play-touch text-center font-bold text-[11px] text-play-given leading-tight"
                >
                  {DEAD_END_NOTICE_LABEL}
                </span>
              ) : null}
            </span>
          ))}
        </div>
        {Array.from({ length: bayCount + 1 }, (_, index) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: 位置そのものが区切りを表す
            key={index}
            aria-hidden="true"
            data-clear="vanish"
            // 面で描くと、位置の端数によって線の太さがそろわないので、縁の線で描く。
            className="absolute inset-y-0 border-l-(length:--border-width-play-rule-strong) border-play-rule-strong group-data-cleared/clear:opacity-0"
            style={{
              left: `calc((100% + var(--spacing-play-pieces)) * ${index / bayCount} - (var(--spacing-play-pieces) + var(--border-width-play-rule-strong)) / 2)`,
            }}
          />
        ))}
        <ul
          ref={listRef}
          aria-label={`待機枠 ${bayCount}か所中${waitingCars.length}台`}
          className="absolute inset-0 grid grid-rows-1 gap-play-pieces"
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
              className="min-h-0"
            >
              <ShuttleParkingCarBody
                car={cars[carId]!}
                front="right"
                place={{ type: "bay", seatedCount }}
                arrivalMs={carId === arrival?.carId ? arrival.shownMs : null}
                label={describeWaitingCar(cars[carId]!, seatedCount)}
              />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
