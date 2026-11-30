import { MAGIC_SQUARE_MEMO_CAPACITY } from "@/games/magic-square/puzzle/rules";
import type { MagicSquareMemo } from "@/games/magic-square/puzzle/state";
import { scaleByMagicSquareCell } from "@/games/magic-square/ui/board/board-layout";
import { magicSquareTone } from "@/games/magic-square/ui/magic-square-tone";

/** マスの一辺に対する、メモの字の大きさ。 */
const MEMO_FONT_RATIO = 0.26;

type CellMemoProps = {
  memo: MagicSquareMemo;
};

/** 空きのマスに書いたメモ。書ける数の枠を2列×2行に並べ、書いた順に左上から埋める。 */
export function CellMemo({ memo }: CellMemoProps) {
  return (
    <span
      aria-hidden="true"
      className="relative grid size-full grid-cols-2 grid-rows-2 place-items-center font-medium tabular-nums leading-none"
      style={{
        color: magicSquareTone.memoInk,
        fontSize: scaleByMagicSquareCell(MEMO_FONT_RATIO),
        padding: scaleByMagicSquareCell(0.03),
      }}
    >
      {Array.from({ length: MAGIC_SQUARE_MEMO_CAPACITY }, (_, slot) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: メモの枠は位置そのものが識別になる
        <span key={slot}>{memo[slot] ?? ""}</span>
      ))}
    </span>
  );
}
