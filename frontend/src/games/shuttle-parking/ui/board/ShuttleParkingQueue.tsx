import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";
import {
  shuttleParkingColorFills,
  shuttleParkingColorNames,
} from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";
import { cn } from "@/lib/utils";

type ShuttleParkingQueueProps = {
  passengers: readonly ShuttleParkingColor[];
  boardedCount: number;
};

type PassengerRun = {
  color: ShuttleParkingColor;
  start: number;
  length: number;
};

/** 1人ぶんの区切りを細くする人数。長い列も幅320の端末で3行に収め、盤面の広さを残す。 */
const LONG_QUEUE_LENGTH = 55;
/** 1人だけの塊の幅（rem）。区切りを細くしても、人数の数字が入る幅を残す。 */
const SINGLE_RUN_REM = 0.5;
/** 2桁の人数は暗い札に載せ、1桁の数字（9 など）と桁の数で読み違えないようにする。 */
const TWO_DIGIT_RUN_LENGTH = 10;
function listRuns(passengers: readonly ShuttleParkingColor[]): PassengerRun[] {
  const runs: PassengerRun[] = [];
  passengers.forEach((color, index) => {
    const last = runs.at(-1);
    if (last && last.color === color) last.length += 1;
    else runs.push({ color, start: index, length: 1 });
  });
  return runs;
}

/**
 * 乗客の列。同じ色の続きを1本の帯にまとめ、帯の中を1人1区切りにする。100人前後の列を数行に収め、
 * 色の切れ目を帯の切れ目で読ませる。残っている塊には、1人でも人数の数字を重ね、区切りを数えずに読めるようにする。
 * 乗った乗客も同じ場所に薄く残し、列の並びを動かさない。次に乗る先頭の乗客の下に線を引く。
 */
export function ShuttleParkingQueue({
  passengers,
  boardedCount,
}: ShuttleParkingQueueProps) {
  const waiting = passengers.slice(boardedCount);
  const runs = listRuns(passengers);
  const slotRem = passengers.length > LONG_QUEUE_LENGTH ? 0.375 : 0.5;
  return (
    <ol
      aria-label={
        waiting.length === 0
          ? "乗客の列 全員が乗りました"
          : `乗客の列 残り${waiting.length}人 先頭から ${waiting
              .map((color) => shuttleParkingColorNames[color])
              .join(" ")}`
      }
      className="flex flex-wrap justify-start gap-x-1 gap-y-1"
    >
      {runs.map((run) => {
        const boardedInRun = Math.min(
          run.length,
          Math.max(0, boardedCount - run.start),
        );
        const remaining = run.length - boardedInRun;
        const personRem = run.length === 1 ? SINGLE_RUN_REM : slotRem;
        return (
          <li
            key={run.start}
            aria-hidden="true"
            className="flex flex-col gap-0.5"
          >
            <span className="relative flex overflow-hidden rounded-[3px]">
              {Array.from({ length: run.length }, (_, offset) => {
                const index = run.start + offset;
                return (
                  <span
                    key={index}
                    data-passenger-state={
                      index < boardedCount
                        ? "boarded"
                        : index === boardedCount
                          ? "head"
                          : "waiting"
                    }
                    className={cn(
                      "h-4 border-black/35 border-l first:border-l-0",
                      index < boardedCount && "opacity-20",
                    )}
                    style={{
                      width: `${personRem}rem`,
                      backgroundColor: shuttleParkingColorFills[run.color],
                    }}
                  />
                );
              })}
              {remaining > 0 ? (
                <span
                  className="absolute inset-y-0 flex items-center justify-center"
                  style={{
                    left: `${boardedInRun * personRem}rem`,
                    width: `${remaining * personRem}rem`,
                  }}
                >
                  <span
                    data-run-count={remaining}
                    data-two-digit={
                      remaining >= TWO_DIGIT_RUN_LENGTH ? "" : undefined
                    }
                    className={cn(
                      "font-bold text-[11px] text-white leading-none",
                      remaining >= TWO_DIGIT_RUN_LENGTH
                        ? "rounded-[3px] bg-black/70 px-[2px] py-px"
                        : "[text-shadow:0_0_2px_rgb(0_0_0/0.9),0_0_1px_rgb(0_0_0)]",
                    )}
                  >
                    {remaining}
                  </span>
                </span>
              ) : null}
            </span>
            <span className="flex">
              {Array.from({ length: run.length }, (_, offset) => (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: 印は帯の中の位置で決まる
                  key={offset}
                  className={cn(
                    "h-0.5 rounded-full",
                    run.start + offset === boardedCount
                      ? "bg-foreground"
                      : "bg-transparent",
                  )}
                  style={{ width: `${personRem}rem` }}
                />
              ))}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
