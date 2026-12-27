// 長さは、マス1つの大きさを1として表す。

/** 盤面の縁の余白。行・列の端に付ける違反の印を置く。 */
export const BOARD_PADDING = 0.26;

export function getPaddedFigureSideLength(cellCount: number): number {
  return cellCount + 2 * BOARD_PADDING;
}

/** 盤面の縁の余白。4×4の盤面でも、8×8の盤面と同じ、盤面の幅に対する比にする。 */
function getBoardPadding(size: number): number {
  return (BOARD_PADDING * size) / 8;
}

export function getBoardPaddingPercentage(size: number): string {
  return `${100 * getBoardPadding(size)}%`;
}

/** 縁の余白も列と行として置く。マスは2本目の線から始まる。 */
export function getBoardTracks(size: number): string {
  const padding = `minmax(0, ${getBoardPadding(size)}fr)`;
  return `${padding} repeat(${size}, minmax(0, 1fr)) ${padding}`;
}

/** 大きさを持つコンテナに収まるいちばん大きい正方形の盤面にする。 */
export function getFittedBoardStyle(maxWidth: string): {
  width: string;
  height: string;
} {
  const side = `min(100cqw, 100cqh, ${maxWidth})`;
  return { width: side, height: side };
}
