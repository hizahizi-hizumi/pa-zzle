import { playPartStyles } from "@/components/play-part-styles";
import type { FukumenzanDigit } from "@/games/fukumenzan/puzzle/state";
import { cn } from "@/lib/utils";

type FukumenzanCandidateMarksProps = {
  candidates: readonly FukumenzanDigit[];
  usedDigits: readonly (FukumenzanDigit | null)[];
};

const CANDIDATES_PER_ROW = 5;

const ROW_HEIGHT = "1.077em";
const LAST_ROW_BOTTOM = { oneRow: 12, twoRows: 5 } as const;

export function FukumenzanCandidateMarks({
  candidates,
  usedDigits,
}: FukumenzanCandidateMarksProps) {
  const twoRows = candidates.length > CANDIDATES_PER_ROW;
  const firstRowLength = twoRows
    ? Math.ceil(candidates.length / 2)
    : candidates.length;
  const rows = [
    candidates.slice(0, firstRowLength),
    candidates.slice(firstRowLength),
  ].filter((row) => row.length > 0);
  const bottom = twoRows ? LAST_ROW_BOTTOM.twoRows : LAST_ROW_BOTTOM.oneRow;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 text-[length:max(13*var(--fukumenzan-px),min(0.6875rem,21cqh))]"
      style={{ bottom: `calc(${bottom} * var(--fukumenzan-px))` }}
    >
      {rows.map((row) => (
        <span
          key={row.join()}
          className="flex items-center justify-center"
          style={{ height: ROW_HEIGHT }}
        >
          {row.map((digit) => (
            <span
              key={digit}
              data-fukumenzan-candidate={digit}
              data-fukumenzan-used={usedDigits.includes(digit) || undefined}
              className={cn(
                "flex w-[0.738em] justify-center",
                playPartStyles.memo,
                // 選んだ面の上でも読めるよう、色は薄くせず、斜めの線で消す。
                usedDigits.includes(digit) &&
                  "relative after:absolute after:top-1/2 after:left-1/2 after:h-px after:w-[1.15em] after:-translate-1/2 after:-rotate-60 after:bg-current",
              )}
            >
              {digit}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}
