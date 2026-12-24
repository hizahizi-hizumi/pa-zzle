import {
  getReflectionCellPosition,
  type ReflectionBoard,
} from "@/games/reflection/puzzle/board";
import {
  isReflectionStepTurnedBack,
  isSameReflectionEntry,
  listReflectionEntries,
  type ReflectionEntry,
  type ReflectionLaserStep,
  type ReflectionLaserTrace,
  type ReflectionSide,
  stepReflectionPosition,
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

/** `ReflectionPieceIcon` の鏡の面は、どの鏡もマスの中心からほぼこの長さだけ手前にある。 */
const MIRROR_FACE_DISTANCE = 0.2;

function getTurnPoint(
  size: number,
  step: ReflectionLaserStep,
): ReflectionPoint {
  const center = getCellCenter(size, step.cellIndex);
  if (!isReflectionStepTurnedBack(step)) return center;

  const { row, column } = stepReflectionPosition(0, 0, step.entering);
  return {
    x: center.x - column * MIRROR_FACE_DISTANCE,
    y: center.y - row * MIRROR_FACE_DISTANCE,
  };
}

const LIT_CELL_INSET = 0.02;

export function getReflectionLitCellRect(
  size: number,
  cellIndex: number,
): ReflectionRect {
  const center = getCellCenter(size, cellIndex);
  const side = 1 - LIT_CELL_INSET * 2;
  return {
    x: center.x - side / 2,
    y: center.y - side / 2,
    width: side,
    height: side,
  };
}

type ReflectionLightHit = ReflectionPoint & {
  /** 光を入れてから当たるまでに進んだ割合。 */
  progress: number;
};

export function getReflectionStepProgress(
  { path, exit }: ReflectionLaserTrace,
  stepIndex: number,
): number {
  // 吸い込まれた光は、最後のマスの中心で止まる。
  const travelledCells = exit === null ? path.length - 0.5 : path.length;
  return (stepIndex + 0.5) / travelledCells;
}

type ReflectionLitStep = {
  cellIndex: number;
  progress: number;
  passedAgain: boolean;
};

export function listReflectionLitSteps(
  trace: ReflectionLaserTrace,
): ReflectionLitStep[] {
  return trace.path.map(({ cellIndex }, stepIndex) => ({
    cellIndex,
    progress: getReflectionStepProgress(trace, stepIndex),
    passedAgain: trace.path
      .slice(0, stepIndex)
      .some((earlier) => earlier.cellIndex === cellIndex),
  }));
}

export function listReflectionLightHits(
  size: number,
  trace: ReflectionLaserTrace,
): ReflectionLightHit[] {
  return trace.path.flatMap((step, stepIndex) =>
    step.leaving === step.entering
      ? []
      : [
          {
            ...getCellCenter(size, step.cellIndex),
            progress: getReflectionStepProgress(trace, stepIndex),
          },
        ],
  );
}

export const FRAME_WIDTH = 0.11;
const FRAME_SIDE_DEPTH = 0.05;
export const PORT_WIDTH = 0.4;

export const LASER_TIP_OUTSET = FRAME_WIDTH + 0.04;

type ReflectionRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type ReflectionFrameBar = { face: ReflectionRect; side: ReflectionRect };

function shiftToSide(face: ReflectionRect): ReflectionFrameBar {
  return { face, side: { ...face, y: face.y + FRAME_SIDE_DEPTH } };
}

/** 縦の枠の側面は、すぐ下の口にある光の端へかぶらないよう、枠の長さの中に収める。 */
function fitSideWithin(bar: ReflectionRect): ReflectionFrameBar {
  return shiftToSide({ ...bar, height: bar.height - FRAME_SIDE_DEPTH });
}

/** 枠は盤面の外側に描く。内側に描くと、マスの中心が外周の数字と光路からずれる。 */
export function listReflectionFrameBars(size: number): ReflectionFrameBar[] {
  const start = BOARD_OFFSET;
  const end = BOARD_OFFSET + size;
  const ports = Array.from({ length: size }, (_, index) => ({
    from: start + index + 0.5 - PORT_WIDTH / 2,
    to: start + index + 0.5 + PORT_WIDTH / 2,
  }));
  return Array.from({ length: size + 1 }, (_, index) => ({
    from: ports[index - 1]?.to ?? start - FRAME_WIDTH,
    to: ports[index]?.from ?? end + FRAME_WIDTH,
    abovePort: index < size,
  })).flatMap(({ from, to, abovePort }) => {
    const length = to - from;
    const horizontal = { x: from, width: length, height: FRAME_WIDTH };
    const vertical = { y: from, width: FRAME_WIDTH, height: length };
    const buildVertical = abovePort ? fitSideWithin : shiftToSide;
    return [
      shiftToSide({ ...horizontal, y: start - FRAME_WIDTH }),
      shiftToSide({ ...horizontal, y: end }),
      buildVertical({ ...vertical, x: start - FRAME_WIDTH }),
      buildVertical({ ...vertical, x: end }),
    ];
  });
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
    .map((step) => getTurnPoint(size, step));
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
