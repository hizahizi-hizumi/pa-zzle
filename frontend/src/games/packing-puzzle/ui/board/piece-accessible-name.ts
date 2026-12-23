import type {
  PackingPuzzleCell,
  PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";

/** 問題のピースの並びは答えを左上から読んだ順なので、番号には手元の並び（`listTrayOrder`）を使う。 */
export function getPieceAccessibleName(
  trayIndex: number,
  { cells }: PackingPuzzleShape,
  position: PackingPuzzleCell | null,
): string {
  const place =
    position === null
      ? "手元"
      : `枠の${position.row + 1}行${position.column + 1}列から`;
  return `ピース${trayIndex + 1} ${cells.length}マス ${place}`;
}
