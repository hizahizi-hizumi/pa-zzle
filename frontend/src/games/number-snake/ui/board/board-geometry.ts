import { getNumberSnakeCellPosition } from "@/games/number-snake/puzzle/board";

/** 盤面の左上を原点に、マスの一辺を1とした座標。 */
export type BoardPoint = { x: number; y: number };

/** 玉の下を通す線の太さ。玉からはみ出す部分だけが見える。 */
export const CORD_WIDTH = 0.16;

/** 斜めに交わる線の上下を見分けるために、上の線の両脇に空ける幅。 */
export const CORD_CASING_WIDTH = 0.23;

/**
 * なぞる指が入ったとみなす、マスの中心からの距離。
 * 斜めのなぞりがずれても両脇のマスを拾わず、角を丸めたなぞりでも狙ったマスを拾う大きさ。
 */
export const FINGER_REACH = 0.46;

const FINGER_SAMPLE_STEP = 1 / 12;

export function getCellCenter(size: number, cellIndex: number): BoardPoint {
  const { row, column } = getNumberSnakeCellPosition(size, cellIndex);
  return { x: column + 0.5, y: row + 0.5 };
}

export function findCellAt(size: number, { x, y }: BoardPoint): number | null {
  const column = Math.floor(x);
  const row = Math.floor(y);
  // 大きさの測れない盤面では座標が数にならないので、範囲の中であることを確かめる。
  return column >= 0 && row >= 0 && column < size && row < size
    ? row * size + column
    : null;
}

function findReachedCell(size: number, point: BoardPoint): number | null {
  const cellIndex = findCellAt(size, point);
  if (cellIndex === null) {
    return null;
  }
  const center = getCellCenter(size, cellIndex);
  return Math.hypot(point.x - center.x, point.y - center.y) <= FINGER_REACH
    ? cellIndex
    : null;
}

/** `from` から `to` まで動かした指が入ったマスを、入った順に返す。続けて同じマスは入れない。 */
export function listFingerCells(
  size: number,
  from: BoardPoint,
  to: BoardPoint,
): number[] {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const sampleCount = Math.max(
    1,
    Math.ceil(Math.hypot(deltaX, deltaY) / FINGER_SAMPLE_STEP),
  );
  const cellIndices: number[] = [];
  for (let sample = 1; sample <= sampleCount; sample += 1) {
    const ratio = sample / sampleCount;
    const cellIndex = findReachedCell(size, {
      x: from.x + deltaX * ratio,
      y: from.y + deltaY * ratio,
    });
    if (cellIndex !== null && cellIndex !== cellIndices.at(-1)) {
      cellIndices.push(cellIndex);
    }
  }
  return cellIndices;
}
