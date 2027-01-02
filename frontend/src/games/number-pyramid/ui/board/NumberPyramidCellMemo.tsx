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
        className="grid size-[90%] grid-cols-3 grid-rows-3 place-items-center text-[calc(var(--number-pyramid-cell)*0.28)] text-play-memo leading-none font-medium"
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
        hasThreeDigits
          ? "text-[calc(var(--number-pyramid-cell)*0.2)]"
          : "text-[calc(var(--number-pyramid-cell)*0.27)]",
        "grid w-[88%] grid-cols-2 place-items-center gap-y-[6%] text-play-memo leading-none font-medium",
      )}
    >
      {written.map((value) => (
        <span key={value}>{value}</span>
      ))}
    </span>
  );
}
