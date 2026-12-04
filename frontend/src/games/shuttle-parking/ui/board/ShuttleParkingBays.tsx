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
  /** 満席になって、待機枠を出ていく途中の車。 */
  departingCarId?: ShuttleParkingCarId | null;
  /** 待機枠と同じ行の、左の空きに置く操作。待機枠には重ねない。 */
  leadingAction?: ReactNode;
  /** 待機枠が埋まっていて出せなかった操作ごとに変わる値。変わるたびに待機枠を揺らす。 */
  fullNoticeKey?: number | null;
  /**
   * 出したらすぐ詰むので出せなかった操作ごとに変わる値。変わるたびに、次に入るはずだった空き枠に短い言葉を出す
   * （前をふさぐ車を光らせるのと同じく、出せないわけを押した所の近くで見せる）。
   */
  deadEndNoticeKey?: number | null;
};

/** 出したらすぐ詰むので枠に入れられないわけの言葉。 */
export const DEAD_END_NOTICE_LABEL = "入れると詰み";

function describeWaitingCar(
  car: ShuttleParkingCar,
  seatedCount: number,
): string {
  return `${shuttleParkingColorNames[car.color]}の車 ${car.capacity}席中${seatedCount}人`;
}

const slideMs = 200;

const fullBaysOutlineKeyframes = [
  { outline: "2px solid var(--foreground)", outlineOffset: "2px" },
  { outline: "2px solid var(--foreground)", outlineOffset: "2px" },
];

/**
 * 待機枠。入った順に左から並べ、先に入った車ほど先に乗せることを並びで見せる。
 * 車が出発すると、残った車は左へ詰めて動き、どの車が残ったかを目で追えるようにする。
 */
export function ShuttleParkingBays({
  cars,
  bayCount,
  waitingCars,
  departingCarId = null,
  leadingAction,
  fullNoticeKey = null,
  deadEndNoticeKey = null,
}: ShuttleParkingBaysProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const carElements = useRef(new Map<ShuttleParkingCarId, HTMLElement>());
  const lastLefts = useRef(new Map<ShuttleParkingCarId, number>());

  useLayoutEffect(() => {
    const lefts = new Map<ShuttleParkingCarId, number>();
    for (const [carId, element] of carElements.current) {
      const left = element.getBoundingClientRect().left;
      lefts.set(carId, left);
      const previous = lastLefts.current.get(carId);
      if (
        previous !== undefined &&
        previous !== left &&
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

  useLayoutEffect(() => {
    if (fullNoticeKey === null) return;
    const list = listRef.current;
    if (typeof list?.animate !== "function") return;
    if (prefersReducedMotion()) {
      // 揺らさずに、待機枠の行に点滅しない縁を短く出して、満杯が原因だと見せる。地が明るいので文字の色で描く。
      list.animate(fullBaysOutlineKeyframes, 600);
      return;
    }
    list.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-4px)" },
        { transform: "translateX(4px)" },
        { transform: "translateX(0)" },
      ],
      { duration: 240, easing: "ease-in-out" },
    );
  }, [fullNoticeKey]);

  const columns: CSSProperties = {
    gridTemplateColumns: `repeat(${bayCount}, minmax(0, 1fr))`,
  };
  return (
    <div className="flex items-center gap-2">
      {leadingAction}
      <div ref={listRef} className="relative min-w-0 flex-1">
        <div aria-hidden="true" className="grid gap-1.5" style={columns}>
          {Array.from({ length: bayCount }, (_, index) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: 位置そのものが枠を表す
              key={index}
              className="h-12 rounded-md border-(length:--border-width-normal) border-dashed border-foreground/25 bg-background/40"
            />
          ))}
        </div>
        <ul
          aria-label={`待機枠 ${bayCount}か所中${waitingCars.length}台`}
          className="absolute inset-0 grid gap-1.5"
          style={columns}
        >
          {deadEndNoticeKey !== null && waitingCars.length < bayCount ? (
            <li
              key={`dead-end-${deadEndNoticeKey}`}
              role="status"
              aria-label="この車を枠に入れると、すぐ詰みます"
              // 枠より言葉が長い幅でも1行に収め、はみ出す分は隣の枠に重ねる（短く出て消える知らせなので、隣を隠すのは一瞬）。
              // 右端の枠では、画面の外へはみ出さないよう左へ伸ばす。
              className="shuttle-parking-dead-end-notice z-10 flex w-max min-w-full items-center justify-center whitespace-nowrap rounded-md bg-foreground/85 px-1.5 font-bold text-[11px] text-background"
              style={{
                gridRowStart: 1,
                gridColumnStart: waitingCars.length + 1,
                justifySelf:
                  waitingCars.length + 1 === bayCount ? "end" : "center",
              }}
            >
              {DEAD_END_NOTICE_LABEL}
            </li>
          ) : null}
          {waitingCars.map(({ carId, seatedCount }) => (
            <li
              key={carId}
              ref={(element) => {
                if (element) carElements.current.set(carId, element);
                else carElements.current.delete(carId);
              }}
              data-car-id={carId}
              className={cn(
                "flex items-center px-1.5 py-1.5",
                carId === departingCarId
                  ? "shuttle-parking-departing-car"
                  : "shuttle-parking-arriving-car",
              )}
              style={
                {
                  "--depart-ms": `${SHUTTLE_PARKING_DEPART_MS}ms`,
                } as CSSProperties
              }
            >
              <ShuttleParkingCarBody
                car={cars[carId]!}
                orientation="horizontal"
                front="right"
                seatedCount={seatedCount}
                label={describeWaitingCar(cars[carId]!, seatedCount)}
                className="mx-auto max-w-24"
              />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
