import type { TangramPoint } from "@/games/tangram/puzzle/geometry";
import type { BoardPoint } from "@/games/tangram/ui/board/board-geometry";

/** `center` は運んでいるピースの中心。`landing` は今離したら置く所。 */
export type CarriedPiece = {
  pieceIndex: number;
  center: BoardPoint;
  landing: TangramPoint | null;
};
