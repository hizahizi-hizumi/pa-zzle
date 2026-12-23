import type {
  PackingPuzzleCell,
  PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";

export function getPieceAccessibleName(
  pieceIndex: number,
  { cells }: PackingPuzzleShape,
  position: PackingPuzzleCell | null,
): string {
  const place =
    position === null
      ? "手元"
      : `枠の${position.row + 1}行${position.column + 1}列から`;
  return `ピース${pieceIndex + 1} ${cells.length}マス ${place}`;
}
