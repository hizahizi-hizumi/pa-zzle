import { playPartStyles } from "@/components/play-part-styles";
import { NUMBER_PYRAMID_BASE_VALUES } from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidMemo } from "@/games/number-pyramid/puzzle/state";
import { cn } from "@/lib/utils";

type NumberPyramidCellMemoProps = {
  row: number;
  memo: NumberPyramidMemo;
};

export function NumberPyramidCellMemo({
  row,
  memo: { numbers, draft },
}: NumberPyramidCellMemoProps) {
  if (row === 0) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "grid size-[90%] grid-cols-3 grid-rows-3 place-items-center text-[28cqw] leading-none",
          playPartStyles.memo,
        )}
      >
        {NUMBER_PYRAMID_BASE_VALUES.map((value) => (
          <span key={value}>{numbers.includes(value) ? value : ""}</span>
        ))}
      </span>
    );
  }
  const written = draft === null ? numbers : [...numbers, draft];
  const hasThreeDigits = written.some((value) => value >= 100);
  return (
    <span
      aria-hidden="true"
      className={cn(
        hasThreeDigits ? "text-[20cqw]" : "text-[28cqw]",
        "grid w-[88%] grid-cols-2 place-items-center gap-y-[6%] leading-none",
        playPartStyles.memo,
      )}
    >
      {written.map((value) => (
        <span key={value}>{value}</span>
      ))}
    </span>
  );
}
