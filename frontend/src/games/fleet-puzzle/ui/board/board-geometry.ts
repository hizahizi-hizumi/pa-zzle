import type { FleetPuzzleLine } from "@/games/fleet-puzzle/puzzle/board";
import {
  createFleetPuzzlePress,
  type FleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";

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
  stroke: FleetPuzzleStroke;
};

export function startStraightStroke(cellIndex: number): StraightStroke {
  return { axis: null, stroke: createFleetPuzzlePress(cellIndex) };
}

function getOvershoot(position: number, start: number): number {
  return Math.max(start - position, position - (start + 1));
}

/** 隣の行や列へはみ出さないよう、始めのマスを先に出た向きに固定する。始めのマスへ戻ったら、向きを決め直せる。 */
export function extendStraightStroke(
  size: number,
  { axis, stroke }: StraightStroke,
  { x, y }: BoardPoint,
): StraightStroke {
  const startIndex = stroke.cellIndices[0] ?? 0;
  const returnedToStart = {
    axis: null,
    stroke: { ...stroke, cellIndices: [startIndex] },
  };
  const startRow = Math.floor(startIndex / size);
  const startColumn = startIndex % size;
  const horizontalOvershoot = getOvershoot(x, startColumn);
  const verticalOvershoot = getOvershoot(y, startRow);
  const started =
    Math.max(horizontalOvershoot, verticalOvershoot) >= STROKE_START_INSET;
  if (axis === null && !started) {
    return returnedToStart;
  }

  const strokeAxis =
    axis ?? (horizontalOvershoot >= verticalOvershoot ? "row" : "column");
  const [position, start, step] =
    strokeAxis === "row" ? [x, startColumn, 1] : [y, startRow, size];
  const end = Math.min(size - 1, Math.max(0, Math.floor(position)));
  if (end === start) {
    return returnedToStart;
  }
  const cellStep = Math.sign(end - start) * step;
  return {
    axis: strokeAxis,
    stroke: {
      cellIndices: Array.from(
        { length: Math.abs(end - start) + 1 },
        (_, distance) => startIndex + distance * cellStep,
      ),
      firstNeighborIndex: stroke.firstNeighborIndex ?? startIndex + cellStep,
    },
  };
}

export function getCellCenter(size: number, cellIndex: number): BoardPoint {
  return {
    x: (cellIndex % size) + 0.5,
    y: Math.floor(cellIndex / size) + 0.5,
  };
}

/** 盤面の絵の viewBox。数字の帯を含まない、マスの範囲だけ。 */
export function getChartViewBox(size: number): string {
  return `0 0 ${size} ${size}`;
}

/** 2つの船のマスが接する点。斜めなら共有する角、隣り合うなら共有する辺の中央。 */
export function getTouchingPoint(
  size: number,
  [left, right]: readonly [number, number],
): BoardPoint {
  const leftCenter = getCellCenter(size, left);
  const rightCenter = getCellCenter(size, right);
  return {
    x: (leftCenter.x + rightCenter.x) / 2,
    y: (leftCenter.y + rightCenter.y) / 2,
  };
}

const SPAN_GAP = 0.14;
const SPAN_END_INSET = 0.12;

export type LengthSpan = {
  from: BoardPoint;
  to: BoardPoint;
  vertical: boolean;
};

/** 続いた船のマスの長さを示す線。船の上（縦の船は左）に添え、盤の縁に接する船だけ反対側に添える。 */
export function getLengthSpan(
  size: number,
  run: readonly number[],
): LengthSpan {
  const start = getCellCenter(size, run[0] ?? 0);
  const end = getCellCenter(size, run.at(-1) ?? 0);
  const vertical = start.x === end.x;
  const cross = vertical ? start.x : start.y;
  const offset = 0.5 + SPAN_GAP;
  const side = cross - offset < 0 ? cross + offset : cross - offset;
  const reach = 0.5 - SPAN_END_INSET;
  return vertical
    ? {
        from: { x: side, y: start.y - reach },
        to: { x: side, y: end.y + reach },
        vertical,
      }
    : {
        from: { x: start.x - reach, y: side },
        to: { x: end.x + reach, y: side },
        vertical,
      };
}
