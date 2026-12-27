import type { CSSProperties } from "react";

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

/** 盤面の図の寸法は、図の幅がこの px のときの値で決め、盤面ではマスの一辺を1とした値に直して使う。 */
export const FIGURE_WIDTH_PX = 345;
/** 遊び方の小さい盤面は、出題する一番小さい盤面と同じマスの大きさで寸法を決める。 */
const SMALLEST_PROBLEM_SIZE = 5;

/** ストックの受け皿の高さと、中のピースの一辺。どちらも、幅が `FIGURE_WIDTH_PX` のときの px。 */
export const STOCK_HEIGHT_PX = 54;
export const stockPieceSidePx = { roomy: 38, crowded: 31 } as const;

/** 数字の高さと幅が、文字の大きさに占める割合。 */
export const DIGIT_HEIGHT_RATIO = 0.72;
const DIGIT_WIDTH_RATIO = 0.62;

/** 盤面の外に、外周の数字と枠を置く帯の幅。押せる範囲をマスと同じ大きさにするため、1マス分を取る。 */
const BOARD_OFFSET = 1;

const STOCK_MINIMUM_HEIGHT = "2.75rem";
const STOCK_MAXIMUM_WIDTH = "28rem";

/** 盤面とストックを縦に並べる大きさ。高さが足りない画面では、マスを小さくしないよう、先にストックを低くする。 */
export function getReflectionStageStyles({
  reservedHeight,
  maximumWidth,
  stockSideMargin = "0px",
}: {
  /** 盤面とストックのほかに、縦に使う長さ。 */
  reservedHeight: string;
  maximumWidth: string;
  stockSideMargin?: string;
}): { board: CSSProperties; stock: CSSProperties } {
  const boardWidth = `min(100cqw, 100cqh - ${reservedHeight} - ${STOCK_MINIMUM_HEIGHT}, ${maximumWidth})`;
  const stockWidth = `min(${boardWidth} - ${stockSideMargin} * 2, ${STOCK_MAXIMUM_WIDTH})`;
  return {
    board: { width: boardWidth },
    stock: {
      width: stockWidth,
      height: `max(${STOCK_MINIMUM_HEIGHT}, min(${stockWidth} * ${STOCK_HEIGHT_PX} / ${FIGURE_WIDTH_PX}, 100cqh - ${boardWidth} - ${reservedHeight}))`,
    },
  };
}

type ReflectionFigureScale = {
  frameWidth: number;
  clueNumber: number;
  clueMark: number;
  clueGap: number;
  /** 押せる範囲の端から、光を入れた数字の面までの間。`along` は盤面の辺に沿う向き、`across` は盤面から離れる向き。 */
  clueTileInset: { along: number; across: number };
};

const figureScales = [
  {
    maximumSize: 6,
    frameWidth: 6,
    clueNumber: 20,
    clueMark: 11,
    clueGap: 4,
    clueTileInset: { along: 3.5, across: 1.5 },
  },
  {
    maximumSize: 7,
    frameWidth: 6,
    clueNumber: 17,
    clueMark: 9.5,
    clueGap: 3.5,
    clueTileInset: { along: 3.5, across: 1.5 },
  },
  {
    maximumSize: 8,
    frameWidth: 6,
    clueNumber: 16,
    clueMark: 9,
    clueGap: 3,
    clueTileInset: { along: 2.5, across: 0.5 },
  },
] as const satisfies readonly (ReflectionFigureScale & {
  maximumSize: number;
})[];

const smallestFigureScale = {
  frameWidth: 5,
  clueNumber: 13,
  clueMark: 8,
  clueGap: 2.5,
  clueTileInset: { along: 1.75, across: 0.25 },
} as const satisfies ReflectionFigureScale;

function getFigureScale(size: number): ReflectionFigureScale {
  return (
    figureScales.find(({ maximumSize }) => size <= maximumSize) ??
    smallestFigureScale
  );
}

export function getReflectionCellPx(size: number): number {
  return (
    FIGURE_WIDTH_PX /
    getReflectionFigureExtent(Math.max(size, SMALLEST_PROBLEM_SIZE))
  );
}

export function getReflectionFrameWidth(size: number): number {
  return getFigureScale(size).frameWidth / getReflectionCellPx(size);
}

export type ReflectionPoint = { x: number; y: number };

export function getReflectionFigureExtent(size: number): number {
  return size + BOARD_OFFSET * 2;
}

export function getReflectionFigureTracks(size: number): string {
  const frame = getReflectionFrameWidth(size);
  const clue = BOARD_OFFSET - frame;
  return `${clue}fr ${frame}fr repeat(${size}, minmax(0, 1fr)) ${frame}fr ${clue}fr`;
}

export function getReflectionBoardGridArea(size: number): {
  gridRow: string;
  gridColumn: string;
} {
  return { gridRow: `3 / span ${size}`, gridColumn: `3 / span ${size}` };
}

type ReflectionClueLayout = {
  numberPx: number;
  markPx: number;
  gapPx: number;
  tilePx: { width: number; height: number };
  /** 縦に積んだ数字と記号は、帯の真ん中に置くと左右だけ盤面から離れて見えるので、上下と同じ近さまで寄せる長さ。右が正。 */
  shiftPx: number;
};

const CLUE_TILE_MAXIMUM_PX = 38;

export function getReflectionClueLayout(
  size: number,
  side: ReflectionSide,
): ReflectionClueLayout {
  const { frameWidth, clueNumber, clueMark, clueGap, clueTileInset } =
    getFigureScale(size);
  const cellPx = getReflectionCellPx(size);
  const along = Math.min(
    cellPx - clueTileInset.along * 2,
    CLUE_TILE_MAXIMUM_PX,
  );
  const across = Math.min(
    cellPx * BOARD_OFFSET - frameWidth - clueTileInset.across * 2,
    CLUE_TILE_MAXIMUM_PX,
  );
  const vertical = side === "top" || side === "bottom";
  const contentHeight = clueNumber * DIGIT_HEIGHT_RATIO + clueGap + clueMark;
  const contentWidth = Math.max(clueNumber * DIGIT_WIDTH_RATIO, clueMark);
  const towardBoard = vertical ? 0 : (contentHeight - contentWidth) / 2;
  return {
    shiftPx: side === "left" ? towardBoard : -towardBoard,
    numberPx: clueNumber,
    markPx: clueMark,
    gapPx: clueGap,
    tilePx: vertical
      ? { width: along, height: across }
      : { width: across - towardBoard * 2, height: along },
  };
}

export type ReflectionLine = { x1: number; y1: number; x2: number; y2: number };

export function listReflectionGridLines(size: number): ReflectionLine[] {
  const start = BOARD_OFFSET;
  const end = start + size;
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

export function getReflectionBoardOrigin(): ReflectionPoint {
  return { x: BOARD_OFFSET, y: BOARD_OFFSET };
}

/** 盤面の縁から `inset` だけ内側の点。負の値で外側になる。 */
export function getReflectionLaserEnd(
  size: number,
  { side, index }: ReflectionEntry,
  inset: number,
): ReflectionPoint {
  const start = BOARD_OFFSET;
  const end = start + size;
  const along = start + index + 0.5;
  switch (side) {
    case "top":
      return { x: along, y: start + inset };
    case "right":
      return { x: end - inset, y: along };
    case "bottom":
      return { x: along, y: end - inset };
    case "left":
      return { x: start + inset, y: along };
  }
}

/** `ReflectionPieceIcon` の鏡の面は、どの鏡もマスの中心からほぼこの長さだけ手前にある。 */
const MIRROR_FACE_DISTANCE = 0.3;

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

export function getReflectionCellRect(
  size: number,
  cellIndex: number,
): ReflectionRect {
  const center = getCellCenter(size, cellIndex);
  return { x: center.x - 0.5, y: center.y - 0.5, width: 1, height: 1 };
}

const SELECTION_FRAME_WIDTH = 0.12;

/** マスの縁だけを囲む形。`fill-rule` を `evenodd` にして塗る。 */
export function getReflectionCellFramePath(
  size: number,
  cellIndex: number,
): string {
  const { x, y } = getReflectionCellRect(size, cellIndex);
  const inner = 1 - SELECTION_FRAME_WIDTH * 2;
  return `M${x},${y}h1v1h-1z M${x + SELECTION_FRAME_WIDTH},${y + SELECTION_FRAME_WIDTH}h${inner}v${inner}h${-inner}z`;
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

export const PORT_WIDTH = 0.38;

type ReflectionRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** 枠は盤面の外側に描く。内側に描くと、マスの中心が外周の数字と光路からずれる。 */
export function listReflectionFrameBars(size: number): ReflectionRect[] {
  const start = BOARD_OFFSET;
  const end = start + size;
  const frameWidth = getReflectionFrameWidth(size);
  const ports = Array.from({ length: size }, (_, index) => ({
    from: start + index + 0.5 - PORT_WIDTH / 2,
    to: start + index + 0.5 + PORT_WIDTH / 2,
  }));
  return Array.from({ length: size + 1 }, (_, index) => ({
    from: ports[index - 1]?.to ?? start - frameWidth,
    to: ports[index]?.from ?? end + frameWidth,
  })).flatMap(({ from, to }) => {
    const length = to - from;
    const horizontal = { x: from, width: length, height: frameWidth };
    const vertical = { y: from, width: frameWidth, height: length };
    return [
      { ...horizontal, y: start - frameWidth },
      { ...horizontal, y: end },
      { ...vertical, x: start - frameWidth },
      { ...vertical, x: end },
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
  const start = getReflectionLaserEnd(size, entry, insets.entry);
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
