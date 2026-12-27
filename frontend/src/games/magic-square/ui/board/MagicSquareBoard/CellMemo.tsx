import { playPartStyles } from "@/components/play-part-styles";
import { MAGIC_SQUARE_MEMO_CAPACITY } from "@/games/magic-square/puzzle/rules";
import type { MagicSquareMemo } from "@/games/magic-square/puzzle/state";
import { scaleByMagicSquareCell } from "@/games/magic-square/ui/board/board-layout";
import { cn } from "@/lib/utils";

type CellMemoProps = {
  memo: MagicSquareMemo;
  fontRatio: number;
};

export function CellMemo({ memo, fontRatio }: CellMemoProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid size-full grid-cols-2 grid-rows-2 place-items-center leading-none",
        playPartStyles.memo,
      )}
      style={{
        fontSize: scaleByMagicSquareCell(fontRatio),
        padding: `${scaleByMagicSquareCell(0.06)} ${scaleByMagicSquareCell(0.03)}`,
      }}
    >
      {Array.from({ length: MAGIC_SQUARE_MEMO_CAPACITY }, (_, slot) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: メモの枠は位置そのものが識別になる
        <span key={slot}>{memo[slot] ?? ""}</span>
      ))}
    </span>
  );
}
