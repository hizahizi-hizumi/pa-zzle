import {
  getShikakuRectangleArea,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import { getCountTagPosition } from "@/games/shikaku/ui/board/board-geometry";
import { ShikakuCountTag } from "@/games/shikaku/ui/board/ShikakuCountTag";

type ShikakuDraftTagProps = {
  board: ShikakuBoard;
  rectangle: ShikakuRectangle;
  endCellIndex: number;
  cellSide: number;
};

/** 周りの数字を隠さないよう、札は数だけにして1マスに収める。 */
export function ShikakuDraftTag({
  board,
  rectangle,
  endCellIndex,
  cellSide,
}: ShikakuDraftTagProps) {
  return (
    <span
      className="pointer-events-none absolute"
      style={getCountTagPosition(board, rectangle, endCellIndex, cellSide)}
    >
      <ShikakuCountTag
        count={getShikakuRectangleArea(rectangle)}
        role="status"
      />
    </span>
  );
}
