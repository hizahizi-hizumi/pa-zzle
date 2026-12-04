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
 * 色の切れ目と人数を帯の長さと区切りで読ませる。乗った乗客も同じ場所に薄く残し、列の並びを動かさない。
 * 次に乗る先頭の乗客の下に線を引き、どこまで乗ったかを列の中で見失わないようにする。
 */
export function ShuttleParkingQueue({
  passengers,
  boardedCount,
}: ShuttleParkingQueueProps) {
  const waiting = passengers.slice(boardedCount);
  return (
    <ol
      aria-label={
        waiting.length === 0
          ? "乗客の列 全員が乗りました"
          : `乗客の列 残り${waiting.length}人 先頭から ${waiting
              .map((color) => shuttleParkingColorNames[color])
              .join(" ")}`
      }
      className="flex flex-wrap justify-start gap-1"
    >
      {listRuns(passengers).map((run) => (
        <li
          key={run.start}
          aria-hidden="true"
          className="flex flex-col gap-0.5"
        >
          <span className="flex overflow-hidden rounded-[3px]">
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
                    "h-4 w-2 border-black/30 border-l first:border-l-0",
                    index < boardedCount && "opacity-20",
                  )}
                  style={{
                    backgroundColor: shuttleParkingColorFills[run.color],
                  }}
                />
              );
            })}
          </span>
          <span className="flex">
            {Array.from({ length: run.length }, (_, offset) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: 印は帯の中の位置で決まる
                key={offset}
                className={cn(
                  "h-0.5 w-2 rounded-full",
                  run.start + offset === boardedCount
                    ? "bg-foreground"
                    : "bg-transparent",
                )}
              />
            ))}
          </span>
        </li>
      ))}
    </ol>
  );
}
