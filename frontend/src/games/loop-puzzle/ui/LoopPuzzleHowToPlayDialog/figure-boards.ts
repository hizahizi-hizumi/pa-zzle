import {
  type LoopPuzzleBoard,
  parseLoopPuzzleBoard,
} from "@/games/loop-puzzle/puzzle/board";
import {
  createEmptyLoopPuzzleEdgeStates,
  type LoopPuzzleEdgeState,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import {
  createLoopPuzzleEnclosingLines,
  listLoopPuzzleLoopEdges,
} from "@/games/loop-puzzle/puzzle/loop";
import type { LoopPuzzleCycleDirection } from "@/games/loop-puzzle/puzzle/transitions";

export type LoopPuzzleFigureState = {
  board: LoopPuzzleBoard;
  edgeStates: LoopPuzzleEdgeStates;
};

/** `hintEdges` は、最初の姿から順に押して見せる辺。 */
export type LoopPuzzleHowToPlayExample = LoopPuzzleFigureState & {
  hintEdges: readonly number[];
};

/** 左が最初からルールに合う例、右がまだ合っていない例。 */
export type LoopPuzzleHowToPlayExamplePair = readonly [
  LoopPuzzleHowToPlayExample,
  LoopPuzzleHowToPlayExample,
];

function drawLines(
  board: LoopPuzzleBoard,
  edges: readonly number[],
): LoopPuzzleEdgeStates {
  return edges.reduce<LoopPuzzleEdgeStates>(
    (edgeStates, edge) => edgeStates.with(edge, "line"),
    createEmptyLoopPuzzleEdgeStates(board),
  );
}

// 縦横2マスの盤面の辺は、横が上の段から 0・1、2・3、4・5、縦が 6・7・8、9・10・11。
const smallBoard = parseLoopPuzzleBoard(["..", ".."]);
const twoClueBoard = parseLoopPuzzleBoard(["2.", ".."]);
const oneClueBoard = parseLoopPuzzleBoard(["..", ".1"]);

export const clueExamples: LoopPuzzleHowToPlayExamplePair = [
  {
    board: twoClueBoard,
    edgeStates: drawLines(twoClueBoard, [4, 9, 6, 0]),
    hintEdges: [7],
  },
  {
    board: oneClueBoard,
    edgeStates: drawLines(oneClueBoard, [4, 5, 11, 8]),
    hintEdges: [],
  },
];

const ring = createLoopPuzzleEnclosingLines(smallBoard, [0, 1]);

export const pathExamples: LoopPuzzleHowToPlayExamplePair = [
  { board: smallBoard, edgeStates: ring, hintEdges: [7] },
  { board: smallBoard, edgeStates: ring.with(3, null), hintEdges: [3] },
];

// 縦3マスの盤面の辺は、横が 0〜7、縦が上の段から 8〜10、11〜13、14〜16。
const tallBoard = parseLoopPuzzleBoard(["..", "..", ".."]);

export const loopExamples: LoopPuzzleHowToPlayExamplePair = [
  {
    board: tallBoard,
    edgeStates: createLoopPuzzleEnclosingLines(tallBoard, [0, 1, 2, 4, 5]),
    hintEdges: [],
  },
  {
    board: tallBoard,
    edgeStates: createLoopPuzzleEnclosingLines(tallBoard, [0, 1, 4, 5]),
    // 2つの輪が向き合う線を消し、空いた両側をつないで1つの輪にする。
    hintEdges: [2, 4, 11, 12],
  },
];

export type LoopPuzzleCycleFigure = {
  direction: LoopPuzzleCycleDirection;
  states: readonly LoopPuzzleEdgeState[];
};

export const cycleFigure: LoopPuzzleCycleFigure = {
  direction: "forward",
  states: [null, "line", "cross"],
};

export const backwardCycleFigure: LoopPuzzleCycleFigure = {
  direction: "backward",
  states: [null, "cross", "line"],
};

const singleCellBoard = parseLoopPuzzleBoard(["."]);

/** 1マスの盤面の、上の辺だけの姿。 */
export function createCycleFrame(
  state: LoopPuzzleEdgeState,
): LoopPuzzleFigureState {
  return {
    board: singleCellBoard,
    edgeStates: createEmptyLoopPuzzleEdgeStates(singleCellBoard).with(0, state),
  };
}

const wideBoard = parseLoopPuzzleBoard([".."]);

export const cycleExample: LoopPuzzleHowToPlayExample = {
  board: wideBoard,
  edgeStates: createEmptyLoopPuzzleEdgeStates(wideBoard),
  hintEdges: [0],
};

const zeroBoard = parseLoopPuzzleBoard(["0."]);

/** 0のまわりの1本を×に変えると、まわりが全部×になる盤面。 */
export const crossExample: LoopPuzzleHowToPlayExample = {
  board: zeroBoard,
  edgeStates: createEmptyLoopPuzzleEdgeStates(zeroBoard)
    .with(0, "cross")
    .with(2, "line")
    .with(4, "cross")
    .with(5, "cross"),
  hintEdges: [2],
};

export const traceExample: LoopPuzzleHowToPlayExample = {
  board: smallBoard,
  edgeStates: createEmptyLoopPuzzleEdgeStates(smallBoard),
  hintEdges: [],
};

/** `traceExample` で、左上の点から右下の点まで順になぞる点。 */
export const traceDots = [0, 1, 2, 5, 8] as const;

/** `traceDots` の終わりから、来た道を戻って見せる先の点。 */
export const traceReturnDot = traceDots[2];

/** 数字が全部合っているのに、輪が2つに分かれている盤面。 */
const splitBoard = parseLoopPuzzleBoard(["33", "..", "33"]);

export const splitFigure: LoopPuzzleFigureState = {
  board: splitBoard,
  edgeStates: createLoopPuzzleEnclosingLines(splitBoard, [0, 1, 4, 5]),
};

const goalBoard = parseLoopPuzzleBoard(["..32", ".0.2", "3322", "2.2."]);
const goalEdgeStates = createLoopPuzzleEnclosingLines(
  goalBoard,
  [2, 3, 7, 8, 10, 11, 12, 13, 14],
);
const goalEdges = listLoopPuzzleLoopEdges(goalBoard, goalEdgeStates);

export const goalLineCount = goalEdges.length;

export function createGoalFigure(drawnCount: number): LoopPuzzleFigureState {
  const drawnEdges = new Set(goalEdges.slice(0, drawnCount));
  return {
    board: goalBoard,
    edgeStates: goalEdgeStates.map((state, edge) =>
      drawnEdges.has(edge) ? state : null,
    ),
  };
}
