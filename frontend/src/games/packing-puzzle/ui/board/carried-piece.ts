import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import type { BoardPoint } from "@/games/packing-puzzle/ui/board/board-geometry";

/** `point` は枠の大きさで描いた四角の左上。`landing` は今離したら入るマス。 */
export type CarriedPiece = {
  pieceIndex: number;
  point: BoardPoint;
  landing: PackingPuzzleCell | null;
};
