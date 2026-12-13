import {
  getReflectionCellPosition,
  type ReflectionBoard,
} from "@/games/reflection/puzzle/board";
import {
  isSameReflectionEntry,
  listReflectionEntries,
  type ReflectionEntry,
  type ReflectionLaserTrace,
  type ReflectionSide,
  traceReflectionLaser,
} from "@/games/reflection/puzzle/laser";

const CLUE_TRACK = 0.8;
const GAP_TRACK = 0.2;
const BOARD_OFFSET = CLUE_TRACK + GAP_TRACK;

export type ReflectionPoint = { x: number; y: number };

export function getReflectionFigureExtent(size: number): number {
  return size + BOARD_OFFSET * 2;
}

export function getReflectionFigureTracks(size: number): string {
  return `${CLUE_TRACK}fr ${GAP_TRACK}fr repeat(${size}, minmax(0, 1fr)) ${GAP_TRACK}fr ${CLUE_TRACK}fr`;
}

export function getReflectionBoardGridArea(size: number): {
  gridRow: string;
  gridColumn: string;
} {
  return { gridRow: `3 / span ${size}`, gridColumn: `3 / span ${size}` };
}

export type ReflectionLine = { x1: number; y1: number; x2: number; y2: number };

export function listReflectionGridLines(size: number): ReflectionLine[] {
  const start = BOARD_OFFSET;
  const end = BOARD_OFFSET + size;
  return Array.from(
    { length: size - 1 },
    (_, index) => start + index + 1,
  ).flatMap((position) => [
    { x1: position, y1: start, x2: position, y2: end },
    { x1: start, y1: position, x2: end, y2: position },
  ]);
}

export function getReflectionClueGridPosition(
  size: number,
  { side, index }: ReflectionEntry,
): { row: number; column: number } {
  const last = size + 4;
  switch (side) {
    case "top":
      return { row: 1, column: index + 3 };
    case "right":
      return { row: index + 3, column: last };
    case "bottom":
      return { row: last, column: index + 3 };
    case "left":
      return { row: index + 3, column: 1 };
  }
}

export function getReflectionOutwardVector(side: ReflectionSide): {
  dx: number;
  dy: number;
} {
  switch (side) {
    case "top":
      return { dx: 0, dy: -1 };
    case "right":
      return { dx: 1, dy: 0 };
    case "bottom":
      return { dx: 0, dy: 1 };
    case "left":
      return { dx: -1, dy: 0 };
  }
}

function getCellCenter(size: number, cellIndex: number): ReflectionPoint {
  const { row, column } = getReflectionCellPosition(size, cellIndex);
  return { x: BOARD_OFFSET + column + 0.5, y: BOARD_OFFSET + row + 0.5 };
}

export function getReflectionClueInnerEdgeMidpoint(
  size: number,
  { side, index }: ReflectionEntry,
): ReflectionPoint {
  const along = BOARD_OFFSET + index + 0.5;
  switch (side) {
    case "top":
      return { x: along, y: CLUE_TRACK };
    case "right":
      return { x: BOARD_OFFSET * 2 + size - CLUE_TRACK, y: along };
    case "bottom":
      return { x: along, y: BOARD_OFFSET * 2 + size - CLUE_TRACK };
    case "left":
      return { x: CLUE_TRACK, y: along };
  }
}

export function getReflectionBoardOrigin(): ReflectionPoint {
  return { x: BOARD_OFFSET, y: BOARD_OFFSET };
}

/**
 * 盤面の縁の、外周の位置 `entry` の列（行）の中点から、盤面の内側へ `inset`（マス単位）だけ入った点。
 * 盤面の外枠は盤面の外側に描くので、盤面の縁が外枠の内側の縁になる。
 */
export function getReflectionLaserEnd(
  size: number,
  entry: ReflectionEntry,
  inset: number,
): ReflectionPoint {
  const anchor = getReflectionClueInnerEdgeMidpoint(size, entry);
  const { dx, dy } = getReflectionOutwardVector(entry.side);
  const distance = GAP_TRACK + inset;
  return { x: anchor.x - dx * distance, y: anchor.y - dy * distance };
}

export type ReflectionLaserEndInsets = {
  entry: number;
  exit: number;
};

export function getReflectionLaserPoints(
  size: number,
  entry: ReflectionEntry,
  trace: ReflectionLaserTrace,
  insets: ReflectionLaserEndInsets,
): ReflectionPoint[] {
  const turns = trace.path
    .filter((step) => step.leaving !== step.entering)
    .map((step) => getCellCenter(size, step.cellIndex));
  const start = getReflectionLaserEnd(
    size,
    entry,
    trace.outcome === "reflect" ? insets.exit : insets.entry,
  );
  const end = trace.exit
    ? [getReflectionLaserEnd(size, trace.exit, insets.exit)]
    : [];
  return [start, ...turns, ...end];
}

export type ReflectionTracedEntry = {
  entry: ReflectionEntry;
  trace: ReflectionLaserTrace;
};

export function listDistinctReflectionLaserTraces(
  board: ReflectionBoard,
): ReflectionTracedEntry[] {
  const traced = listReflectionEntries(board.size).map((entry) => ({
    entry,
    trace: traceReflectionLaser(board, entry),
  }));
  return traced.filter(function isFirstEnd({ trace }, index) {
    const { exit } = trace;
    if (trace.outcome !== "exit" || exit === null) return true;
    const exitIndex = traced.findIndex(({ entry }) =>
      isSameReflectionEntry(entry, exit),
    );
    return index < exitIndex;
  });
}
