import type {
  FleetPuzzleLine,
  FleetPuzzlePlacedMark,
} from "@/games/fleet-puzzle/puzzle/board";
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

export function startStraightStroke(
  cellIndex: number,
  mark: FleetPuzzlePlacedMark,
): StraightStroke {
  return { axis: null, stroke: createFleetPuzzlePress(cellIndex, mark) };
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
      ...stroke,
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
/** 数の丸と✕の丸が重ならない、中心どうしの間。 */
const LABEL_CLEARANCE = 0.5;
const LABEL_STEP = 0.5;

export type LengthSpan = {
  from: BoardPoint;
  to: BoardPoint;
  /** 続いたマスの数を添える所。 */
  label: BoardPoint;
  vertical: boolean;
};

/**
 * 続いた船のマスの長さを示す線。船の上（縦の船は左）に添える。
 * 盤の縁に接する船と、そちらでほかの船がくっついている船は、反対側に添える。
 * 両側でくっついていれば、✕を避けて数をずらす。
 */
export function getLengthSpan(
  size: number,
  run: readonly number[],
  touchingPoints: readonly BoardPoint[] = [],
): LengthSpan {
  const start = getCellCenter(size, run[0] ?? 0);
  const end = getCellCenter(size, run.at(-1) ?? 0);
  const vertical = start.x === end.x;
  const [first, last, cross] = vertical
    ? [start.y, end.y, start.x]
    : [start.x, end.x, start.y];

  function toPoint(along: number, across: number): BoardPoint {
    return vertical ? { x: across, y: along } : { x: along, y: across };
  }

  /** 船のその側の縁で、ほかの船が触れている所。船に沿った位置で返す。 */
  function listTouches(direction: -1 | 1): number[] {
    const edge = cross + direction * 0.5;
    return touchingPoints
      .map(({ x, y }) => (vertical ? [y, x] : [x, y]) as [number, number])
      .filter(
        ([along, across]) =>
          across === edge && along >= first - 0.5 && along <= last + 0.5,
      )
      .map(([along]) => along);
  }

  const sides = ([-1, 1] as const)
    .filter((direction) => {
      const edge = cross + direction * 0.5;
      return edge > 0 && edge < size;
    })
    .map((direction) => ({ direction, touches: listTouches(direction) }));
  const { direction, touches } = sides.find(
    (side) => side.touches.length === 0,
  ) ??
    sides[0] ?? { direction: 1, touches: [] };
  const middle = (first + last) / 2;
  const labelPositions = Array.from(
    { length: (last - first) / LABEL_STEP + 1 },
    (_, index) => first + index * LABEL_STEP,
  ).sort((left, right) => Math.abs(left - middle) - Math.abs(right - middle));
  const labelAlong =
    labelPositions.find((along) =>
      touches.every((touch) => Math.abs(touch - along) >= LABEL_CLEARANCE),
    ) ?? middle;
  const across = cross + direction * (0.5 + SPAN_GAP);
  const reach = 0.5 - SPAN_END_INSET;
  return {
    from: toPoint(first - reach, across),
    to: toPoint(last + reach, across),
    label: toPoint(labelAlong, across),
    vertical,
  };
}
