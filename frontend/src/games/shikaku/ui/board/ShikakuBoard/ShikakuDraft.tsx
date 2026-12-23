import {
  getShikakuRectangleArea,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import { getCountTagPosition } from "@/games/shikaku/ui/board/board-geometry";
import { ShikakuDraftFrame } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuDraftFrame";
import { ShikakuCountTag } from "@/games/shikaku/ui/board/ShikakuCountTag";

type ShikakuDraftProps = {
  board: ShikakuBoard;
  rectangle: ShikakuRectangle;
  endCellIndex: number;
  cellSide: number;
};

/** 引く前の四角の枠と、囲んだマスの数の札。周りの数字を隠さないよう、札は数だけにして1マスに収める。始めのマスだけの間は離しても何も引かないので、札を出さない。 */
export function ShikakuDraft({
  board,
  rectangle,
  endCellIndex,
  cellSide,
}: ShikakuDraftProps) {
  const cellCount = getShikakuRectangleArea(rectangle);
  const tag = getCountTagPosition(board, rectangle, endCellIndex, cellSide);
  return (
    <>
      <ShikakuDraftFrame board={board} rectangle={rectangle} />
      {cellCount > 1 && (
        <ShikakuCountTag
          count={cellCount}
          role="status"
          className="pointer-events-none absolute"
          style={tag}
        />
      )}
    </>
  );
}
