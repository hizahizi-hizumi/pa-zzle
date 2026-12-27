// 長さは、数字の画素を縦横2つに割った点の数で表す。
export const V: string =
  (globalThis as { __v?: { t?: string } }).__v?.t ?? "2b";
const old = V === "now";
export const TERMINAL_CELL_WIDTH = 18;
export const TERMINAL_CELL_HEIGHT = old ? 22 : 18;
export const TERMINAL_SCREEN_PADDING = old ? 14 / 3 : 0;

export const TERMINAL_DIGIT_X = 4;
export const TERMINAL_DIGIT_Y = 3;
export const TERMINAL_DIGIT_WIDTH = 10;

export function getTerminalScreenWidth(columnCount: number): number {
  return TERMINAL_CELL_WIDTH * columnCount + 2 * TERMINAL_SCREEN_PADDING;
}

export function getTerminalScreenHeight(rowCount: number): number {
  return TERMINAL_CELL_HEIGHT * rowCount + 2 * TERMINAL_SCREEN_PADDING;
}

/** 盤面の縁の余白。4×4の盤面でも、8×8の盤面と同じ、盤面の幅に対する比にする。 */
function getBoardPadding(size: number): number {
  return (TERMINAL_SCREEN_PADDING * size) / 8;
}

/** 盤面の縁の余白の、マスの大きさに対する長さ。 */
export function getTerminalBoardPaddingInCell(size: number): {
  inline: string;
  block: string;
} {
  const padding = getBoardPadding(size);
  return {
    inline: `${(100 * padding) / TERMINAL_CELL_WIDTH}%`,
    block: `${(100 * padding) / TERMINAL_CELL_HEIGHT}%`,
  };
}

/** 縁の余白も列と行として置く。マスは2本目の線から始まる。 */
export function getTerminalBoardTracks(size: number): {
  columns: string;
  rows: string;
} {
  const padding = `minmax(0, ${getBoardPadding(size)}fr)`;
  return {
    columns: `${padding} repeat(${size}, minmax(0, ${TERMINAL_CELL_WIDTH}fr)) ${padding}`,
    rows: `${padding} repeat(${size}, minmax(0, ${TERMINAL_CELL_HEIGHT}fr)) ${padding}`,
  };
}

type FittedTerminalBoardLimits = {
  maxWidth: string;
  /** 盤面の上と下に空ける長さの合計。 */
  blockSpace?: string;
};

/**
 * 大きさを持つコンテナに収まるいちばん大きい盤面にする。
 * 高さが足りないときは、マスが押しにくい幅まで縮まないよう、マスを縦長から正方形まで広げる。
 */
export function getFittedTerminalBoardStyle(
  size: number,
  { maxWidth, blockSpace = "0px" }: FittedTerminalBoardLimits,
): { width: string; height: string } {
  const padding = 2 * getBoardPadding(size);
  const width = TERMINAL_CELL_WIDTH * size + padding;
  const height = TERMINAL_CELL_HEIGHT * size + padding;
  const squareCellRatio =
    (TERMINAL_CELL_HEIGHT * width) / (TERMINAL_CELL_WIDTH * height);
  const availableHeight = `(100cqh - (${blockSpace}))`;
  const fittedWidth = `min(100cqw, ${maxWidth}, ${availableHeight} * ${squareCellRatio})`;
  return {
    width: fittedWidth,
    height: `min(${availableHeight}, ${fittedWidth} * ${height / width})`,
  };
}

/** 点の数で表した長さを、マスの幅の何個分かに直す。 */
export function toTerminalCellWidths(length: number): number {
  return length / TERMINAL_CELL_WIDTH;
}
