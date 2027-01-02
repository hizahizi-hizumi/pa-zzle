import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from "react";
import { PIECE_EASING, PIECE_MOVE_MS } from "@/games/play-motion";
import type {
  ShuttleParkingCar,
  ShuttleParkingCarId,
} from "@/games/shuttle-parking/puzzle/lot";
import type { ShuttleParkingWaitingCar } from "@/games/shuttle-parking/puzzle/rules";
import { fastForwardAnimation } from "@/games/shuttle-parking/ui/board/fast-forward";
import { ShuttleParkingCarBody } from "@/games/shuttle-parking/ui/board/ShuttleParkingCarBody";
import { shuttleParkingColorNames } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";
import type { ShuttleParkingDeparture } from "@/games/shuttle-parking/ui/board/use-exit-playback";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";
import "@/games/shuttle-parking/ui/board/shuttle-parking-board.css";

type ShuttleParkingBaysProps = {
  cars: readonly ShuttleParkingCar[];
  bayCount: number;
  waitingCars: readonly ShuttleParkingWaitingCar[];
  departure: ShuttleParkingDeparture | null;
  /** 待機枠の左に並べる。 */
  leadingAction?: ReactNode;
  /** すぐ手詰まりになる車を押すたびに `key` を変え、入るはずだった枠へ言葉を出す。 */
  deadEndNotice: { key: number; bayIndex: number } | null;
};

/** 狭い画面でも隣の車を隠さないよう、枠の幅に収まる2行にする。 */
const DEAD_END_NOTICE_LABEL = "入れると\n手詰まり";

function describeWaitingCar(
  car: ShuttleParkingCar,
  seatedCount: number,
): string {
  return `${shuttleParkingColorNames[car.color]}の車 ${car.capacity}席中${seatedCount}人`;
}

const slideMs = PIECE_MOVE_MS;

/** 満席の車は、隣の枠に重ならない分だけ前へ出ながら消える。 */
const departKeyframes: Keyframe[] = [
  { opacity: 1, transform: "translateX(0)" },
  { opacity: 1, transform: "translateX(0)", offset: 0.3 },
  { opacity: 0, transform: "translateX(18%)" },
];

export function ShuttleParkingBays({
  cars,
  bayCount,
  waitingCars,
  departure,
  leadingAction,
  deadEndNotice,
}: ShuttleParkingBaysProps) {
  const carElements = useRef(new Map<ShuttleParkingCarId, HTMLElement>());
  const listRef = useRef<HTMLUListElement>(null);
  const lastLefts = useRef(new Map<ShuttleParkingCarId, number>());
  const lastListWidth = useRef<number | null>(null);
  const departAnimationRef = useRef<Animation | null>(null);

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
          { duration: slideMs, easing: PIECE_EASING },
        );
      }
    }
    lastLefts.current = lefts;
  });

  const departingCarId = departure?.carId ?? null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: 1台の出発につき1度だけ作る
  useLayoutEffect(() => {
    if (departure === null) return;
    const element = carElements.current.get(departure.carId);
    if (typeof element?.animate !== "function") return;
    const animation = element.animate(departKeyframes, {
      duration: departure.endTime - departure.startTime,
      easing: MOTION_EASING.standard,
      fill: "forwards",
    });
    animation.currentTime = Math.max(0, Date.now() - departure.startTime);
    departAnimationRef.current = animation;
    return () => {
      departAnimationRef.current = null;
      animation.cancel();
    };
  }, [departingCarId]);

  const departEndTime = departure?.endTime ?? null;
  useLayoutEffect(() => {
    if (departAnimationRef.current && departEndTime !== null) {
      fastForwardAnimation(departAnimationRef.current, departEndTime);
    }
  }, [departEndTime]);

  const columns: CSSProperties = {
    gridTemplateColumns: `repeat(${bayCount}, minmax(0, 1fr))`,
  };
  return (
    <div className="mt-px flex items-center gap-play-groups">
      {leadingAction ? (
        <div className="relative z-2 -my-px flex">{leadingAction}</div>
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
              data-bay={index}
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
            // 面で描くと、位置の端数によって線の太さがそろわないので、縁の線で描く。
            className="absolute inset-y-0 border-l-(length:--border-width-play-rule-strong) border-play-rule-strong"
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
              className={cn(
                "min-h-0",
                carId === departure?.carId && "relative z-1",
              )}
            >
              <ShuttleParkingCarBody
                car={cars[carId]!}
                front="right"
                place={{ type: "bay", seatedCount }}
                label={describeWaitingCar(cars[carId]!, seatedCount)}
              />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
