import {
  getShikakuRectangleArea,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  COUNT_TAG_HEIGHT_PX,
  COUNT_TAG_WIDTH_PX,
  getCountTagPosition,
  getRectangleBoxStyle,
} from "@/games/shikaku/ui/board/board-geometry";

type ShikakuDraftProps = {
  board: ShikakuBoard;
  rectangle: ShikakuRectangle;
  endCellIndex: number;
  cellSide: number;
};

/** 引く前の四角の枠と、囲んだマスの数の札。始めのマスだけの間は離しても何も引かないので、札を出さない。 */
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
      <span
        aria-hidden="true"
        data-draft=""
        // 板・包み・赤い四角のどの上でも枠が見えるよう、白い線を濃い線で挟む。
        className="pointer-events-none absolute border-3 border-(--chocolate-draft-line) bg-white/20 shadow-[0_0_0_2px_var(--chocolate-draft-edge),inset_0_0_0_2px_var(--chocolate-draft-edge)]"
        style={getRectangleBoxStyle(board, rectangle)}
      />
      {cellCount > 1 && (
        <span
          role="status"
          className="pointer-events-none absolute flex items-center justify-center whitespace-nowrap rounded-sm border-2 border-(--chocolate-draft-edge) bg-(--chocolate-count-tag) font-bold font-sans text-(--chocolate-count-text) text-base tabular-nums leading-none"
          style={{
            left: tag.left,
            top: tag.bottom - COUNT_TAG_HEIGHT_PX,
            width: COUNT_TAG_WIDTH_PX,
            height: COUNT_TAG_HEIGHT_PX,
          }}
        >
          {cellCount}マス
        </span>
      )}
    </>
  );
}
