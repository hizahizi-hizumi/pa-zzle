import type { FleetPuzzleLine } from "@/games/fleet-puzzle/puzzle/board";

/** 左と上の数字の帯の太さ。マス幅を 1 とする。 */
export const CLUE_BAND_WIDTH = 0.8;

/** 隣のマスへこれだけ入るまで、なぞり始めたとみなさない。押したときの指の滑りで隣まで塗らないため。 */
export const STROKE_START_INSET = 0.15;

/** 左上のマスの角を原点に、マス幅を 1 とした座標。数字の帯は負になる。 */
export type BoardPoint = { x: number; y: number };

export type BoardTarget =
  | { kind: "cell"; cellIndex: number }
  | { kind: "line"; line: FleetPuzzleLine };

export function findBoardTarget(
  size: number,
  { x, y }: BoardPoint,
): BoardTarget | null {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const insideColumns = column >= 0 && column < size;
  const insideRows = row >= 0 && row < size;
  if (insideColumns && insideRows) {
    return { kind: "cell", cellIndex: row * size + column };
  }
  if (x < 0 && insideRows) {
    return { kind: "line", line: { axis: "row", index: row } };
  }
  if (y < 0 && insideColumns) {
    return { kind: "line", line: { axis: "column", index: column } };
  }
  return null;
}

export type StraightStroke = {
  /** なぞりの向き。始めのマスから出ていない間は `null`。 */
  axis: FleetPuzzleLine["axis"] | null;
  /** 始めのマスから指のあるマスまで。 */
  cellIndices: readonly number[];
};

export function startStraightStroke(cellIndex: number): StraightStroke {
  return { axis: null, cellIndices: [cellIndex] };
}

function getOvershoot(position: number, start: number): number {
  return Math.max(start - position, position - (start + 1));
}

/** 隣の行や列へはみ出さないよう、始めのマスを先に出た向きに固定する。始めのマスへ戻ったら、向きを決め直せる。 */
export function extendStraightStroke(
  size: number,
  { axis, cellIndices }: StraightStroke,
  { x, y }: BoardPoint,
): StraightStroke {
  const startIndex = cellIndices[0] ?? 0;
  const startRow = Math.floor(startIndex / size);
  const startColumn = startIndex % size;
  const horizontalOvershoot = getOvershoot(x, startColumn);
  const verticalOvershoot = getOvershoot(y, startRow);
  const started =
    Math.max(horizontalOvershoot, verticalOvershoot) >= STROKE_START_INSET;
  if (axis === null && !started) {
    return startStraightStroke(startIndex);
  }

  const strokeAxis =
    axis ?? (horizontalOvershoot >= verticalOvershoot ? "row" : "column");
  const [position, start, step] =
    strokeAxis === "row" ? [x, startColumn, 1] : [y, startRow, size];
  const end = Math.min(size - 1, Math.max(0, Math.floor(position)));
  if (end === start) {
    return startStraightStroke(startIndex);
  }
  const direction = Math.sign(end - start);
  return {
    axis: strokeAxis,
    cellIndices: Array.from(
      { length: Math.abs(end - start) + 1 },
      (_, distance) => startIndex + distance * direction * step,
    ),
  };
}
