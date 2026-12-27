import type { FukumenzanEquation } from "@/games/fukumenzan/puzzle/equation";

export type FukumenzanEquationCell = { row: number; column: number };

type FukumenzanLetterCell = FukumenzanEquationCell & {
  letterText: string;
};

/** 盤の幅。マスの高さと字の大きさは、この幅のときの px で決める。 */
export const FUKUMENZAN_BOARD_WIDTH = 345;

const MAX_BOARD_WIDTH = "36rem";
const MIN_BOARD_WIDTH = "19rem";
const MIN_TILE_HEIGHT = "2.5rem";

export function getFukumenzanRowCount({ addends }: FukumenzanEquation): number {
  return addends.length + 1;
}

// ＋は最後の足す数の左の空きに書くので、答えと同じ長さで空きが無い式だけ左に1列足す。
export function getFukumenzanColumnCount({
  addends,
  result,
}: FukumenzanEquation): number {
  return addends.at(-1)?.length === result.length
    ? result.length + 1
    : result.length;
}

export function getFukumenzanTileMetrics(equation: FukumenzanEquation): {
  height: number;
  digitSize: number;
} {
  return getFukumenzanRowCount(equation) > 3
    ? { height: 76, digitSize: 37 }
    : { height: 84, digitSize: 42 };
}

/** 盤と、同じ幅でその下に置く入力の段が、置き場所に収まる盤の大きさ。置き場所はサイズコンテナにする。 */
export function getFukumenzanBoardSize(
  equation: FukumenzanEquation,
  inputHeight: string,
): { width: string; height: string } {
  const rowCount = getFukumenzanRowCount(equation);
  const widthPerHeight =
    FUKUMENZAN_BOARD_WIDTH /
    (rowCount * getFukumenzanTileMetrics(equation).height);
  const heightLimit = `(100cqh - ${inputHeight})`;
  // 高さが足りない画面では、札が押しにくくならないよう、幅を残して高さだけを縮める。
  const width = `min(100cqw, ${MAX_BOARD_WIDTH}, max(${MIN_BOARD_WIDTH}, ${heightLimit} * ${widthPerHeight}))`;
  return {
    width,
    height: `max(${rowCount} * ${MIN_TILE_HEIGHT}, min(${width} / ${widthPerHeight}, ${heightLimit}))`,
  };
}

export function listFukumenzanLetterCells(
  equation: FukumenzanEquation,
): FukumenzanLetterCell[] {
  const columnCount = getFukumenzanColumnCount(equation);
  return [...equation.addends, equation.result].flatMap((word, row) =>
    [...word].map((letterText, index) => ({
      letterText,
      row,
      column: columnCount - word.length + index,
    })),
  );
}
