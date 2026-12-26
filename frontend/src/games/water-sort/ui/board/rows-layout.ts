import { POUR_HEADROOM } from "@/games/water-sort/ui/board/pour/pour-path";
import {
  TUBE_HEIGHT,
  TUBE_RIM_OVERHANG,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

/** 段に分けた盤面の寸法は、盤面の幅を 345 としたときの px。 */
export const ROWS_WIDTH = 345;
export const ROW_GAP = 31;
const MIN_COLUMN_COUNT = 3;
const MAX_COLUMN_PITCH = 69;
/** 幅 345 より大きく描ける画面では、左右の空きを使って試験管を太くする。 */
const MAX_ENLARGED_COLUMN_PITCH = 84;
const TUBE_BODY_WIDTH_PER_PITCH = 0.75;
const STANDARD_TUBE_BODY_WIDTH = 50;
/** 太い試験管ほど隣と近く見えるので、列の幅に対する割合より細くする量。 */
const WIDE_TUBE_INSET = 1.75;
/** 太い試験管ほど、横に倒したときに口より上へ高く出る。 */
const HEADROOM_PER_EXTRA_BODY_WIDTH = 0.75;

type RowsLayout = {
  columnCount: number;
  rowCount: number;
  rowsHeight: number;
  tubeWidth: number;
  columnGap: number;
  /** 注ぐ試験管を見出しにかけないために要る、上の段の口より上の空き。 */
  pourHeadroom: number;
};

/** 列が多い盤面では、試験管の長さを変えずに細くして幅に収める。 */
export function getRowsLayout(
  bottleCount: number,
  boardSize: { width: number; height: number } | null,
): RowsLayout {
  const columnCount = Math.max(MIN_COLUMN_COUNT, Math.ceil(bottleCount / 2));
  const rowCount = Math.ceil(bottleCount / columnCount);
  const rowsHeight = TUBE_HEIGHT * rowCount + ROW_GAP * (rowCount - 1);
  const unitPx = boardSize
    ? Math.min(
        boardSize.width / ROWS_WIDTH,
        boardSize.height / rowsHeight,
        (boardSize.height + POUR_HEADROOM) / (rowsHeight + POUR_HEADROOM),
      )
    : 1;
  const columnPitch =
    boardSize && unitPx > 1
      ? Math.min(
          boardSize.width / unitPx / columnCount,
          MAX_ENLARGED_COLUMN_PITCH,
        )
      : Math.min(ROWS_WIDTH / columnCount, MAX_COLUMN_PITCH);
  const proportionalBodyWidth = columnPitch * TUBE_BODY_WIDTH_PER_PITCH;
  const tubeBodyWidth = Math.min(
    proportionalBodyWidth,
    Math.max(STANDARD_TUBE_BODY_WIDTH, proportionalBodyWidth - WIDE_TUBE_INSET),
  );
  const tubeWidth = tubeBodyWidth + TUBE_RIM_OVERHANG * 2;
  return {
    columnCount,
    rowCount,
    rowsHeight,
    tubeWidth,
    columnGap: columnPitch - tubeWidth,
    pourHeadroom:
      POUR_HEADROOM +
      Math.max(0, tubeBodyWidth - STANDARD_TUBE_BODY_WIDTH) *
        HEADROOM_PER_EXTRA_BODY_WIDTH,
  };
}
