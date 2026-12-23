import type { CSSProperties } from "react";
import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";
import {
  shuttleParkingColorNames,
  shuttleParkingColorPaints,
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

/** これより長い列は、幅320の端末でも盤面の広さを残せるよう、1人の幅を細くする。 */
const LONG_QUEUE_LENGTH = 55;
/** 1桁の数字と読み違えないよう、2桁の人数は暗い札に載せる。 */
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

export function ShuttleParkingQueue({
  passengers,
  boardedCount,
}: ShuttleParkingQueueProps) {
  const waiting = passengers.slice(boardedCount);
  const runs = listRuns(passengers);
  return (
    <ol
      aria-label={
        waiting.length === 0
          ? "乗客の列 全員が乗りました"
          : `乗客の列 残り${waiting.length}人 先頭から ${waiting
              .map((color) => shuttleParkingColorNames[color])
              .join(" ")}`
      }
      className={cn(
        // 1人だけのまとまり（--single）は、人の幅を細くしても人数の数字が入る幅にする。
        "flex flex-wrap justify-start gap-x-1 gap-y-0.5 font-sans [--single:0.5rem] min-[22.5rem]:[--single:0.75rem] sm:gap-x-1.5",
        passengers.length > LONG_QUEUE_LENGTH
          ? "[--person:0.375rem] min-[24rem]:[--person:0.4375rem] min-[24rem]:[--single:0.8125rem] sm:[--single:0.875rem] sm:[--person:0.625rem]"
          : "[--person:0.5rem] sm:[--person:0.75rem] sm:[--single:0.875rem]",
      )}
    >
      {runs.map((run) => {
        const boardedInRun = Math.min(
          run.length,
          Math.max(0, boardedCount - run.start),
        );
        const remaining = run.length - boardedInRun;
        const paint = shuttleParkingColorPaints[run.color];
        const personWidth =
          run.length === 1 ? "var(--single)" : "var(--person)";
        return (
          <li
            key={run.start}
            aria-hidden="true"
            className="flex flex-col gap-px"
          >
            <span className="relative flex h-4.5 min-[22.5rem]:h-6 sm:h-8">
              {remaining > 0 ? (
                // 肩から下をひと続きにして、人数の数字を載せる。
                <span
                  className="absolute bottom-0 h-3 rounded-[3px] min-[22.5rem]:h-4.5 sm:h-5.5"
                  style={{
                    left: `calc(${personWidth} * ${boardedInRun})`,
                    width: `calc(${personWidth} * ${remaining})`,
                    backgroundColor: paint.body,
                  }}
                />
              ) : null}
              {Array.from({ length: run.length }, (_, offset) => {
                const index = run.start + offset;
                const boarded = index < boardedCount;
                return (
                  <span
                    key={index}
                    data-passenger={index}
                    className={cn(
                      "relative flex justify-center",
                      // 乗った乗客も場所だけを残し、列の並びを動かさない。
                      boarded ? "items-end" : "items-start",
                    )}
                    style={{ width: personWidth }}
                  >
                    <span
                      className={cn(
                        "aspect-square shrink-0 rounded-full",
                        boarded
                          ? "mb-1 w-1/3 bg-foreground/20"
                          : "w-(--person)",
                      )}
                      style={
                        boarded
                          ? undefined
                          : {
                              backgroundColor: paint.light,
                              boxShadow: `inset 0 0 0 1px ${paint.dark}`,
                            }
                      }
                    />
                  </span>
                );
              })}
              {remaining > 0 ? (
                <span
                  className="absolute bottom-0 flex h-3 items-center justify-center min-[22.5rem]:h-4.5 sm:h-5.5"
                  style={{
                    left: `calc(${personWidth} * ${boardedInRun})`,
                    width: `calc(${personWidth} * ${remaining})`,
                  }}
                >
                  <span
                    data-run-count={remaining}
                    data-two-digit={
                      remaining >= TWO_DIGIT_RUN_LENGTH ? "" : undefined
                    }
                    className={cn(
                      "font-bold text-[11px] text-white leading-none min-[22.5rem]:text-[15px] sm:text-[18px]",
                      remaining >= TWO_DIGIT_RUN_LENGTH
                        ? "rounded-[3px] bg-black/70 px-[2px] py-px"
                        : "shuttle-parking-outlined-number",
                    )}
                    style={{ "--outline": paint.dark } as CSSProperties}
                  >
                    {remaining}
                  </span>
                </span>
              ) : null}
            </span>
            {/* 先頭の乗客を指す印。無い行でも同じ高さを取り、列を動かさない。 */}
            <span className="relative block h-1.25">
              {remaining > 0 && run.start <= boardedCount ? (
                <svg
                  viewBox="0 0 10 6"
                  className="absolute top-0 h-1.25 w-2 -translate-x-1/2 fill-foreground"
                  style={{
                    left: `calc(${personWidth} * ${boardedInRun + 0.5})`,
                  }}
                >
                  <path d="M5 0 10 6H0Z" />
                </svg>
              ) : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
