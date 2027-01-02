import { playPartStyles } from "@/components/play-part-styles";
import { NUMBER_PYRAMID_BASE_VALUES } from "@/games/number-pyramid/puzzle/board";
import { isPartialNumberPyramidNumber } from "@/games/number-pyramid/puzzle/number-entry";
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
  // 桁の足りない数は、候補の数と紛れないよう、続きが要ることを下線で示す。
  const written = (draft === null ? numbers : [...numbers, draft]).map(
    (value) =>
      isPartialNumberPyramidNumber(row, value) ? `${value}_` : String(value),
  );
  const isWide = written.some((text) => text.length >= 3);
  return (
    <span
      aria-hidden="true"
      className={cn(
        isWide ? "text-[20cqw]" : "text-[28cqw]",
        "grid w-[88%] grid-cols-2 place-items-center gap-y-[6%] leading-none",
        playPartStyles.memo,
      )}
    >
      {written.map((text, order) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 書いてある数と同じ数を書きかけていることがあり、並び順そのものが識別になる
        <span key={order}>{text}</span>
      ))}
    </span>
  );
}
