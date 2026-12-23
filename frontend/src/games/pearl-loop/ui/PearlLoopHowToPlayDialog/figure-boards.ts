import {
  type PearlLoopBoard,
  parsePearlLoopBoard,
} from "@/games/pearl-loop/puzzle/board";
import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import { findPearlLoopEdgeBetween } from "@/games/pearl-loop/puzzle/grid";
import { findPearlLoopOnlyLoop } from "@/games/pearl-loop/puzzle/loop";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";

export type PearlLoopHowToPlayHint =
  | { kind: "press"; edge: number }
  /** `from` から、同じ行で右にある `to` まで。 */
  | { kind: "trace"; from: number; to: number };

/** 盤面が `edgeStates` の間だけ、次の手として `hint` を示す。 */
export type PearlLoopHowToPlayHintStep = {
  edgeStates: PearlLoopEdgeStates;
  hint: PearlLoopHowToPlayHint;
};

export type PearlLoopHowToPlayExample = {
  id: string;
  board: PearlLoopBoard;
  edgeStates: PearlLoopEdgeStates;
  hints: readonly PearlLoopHowToPlayHintStep[];
};

function findEdge(board: PearlLoopBoard, from: number, to: number): number {
  const edge = findPearlLoopEdgeBetween(board, from, to);
  if (edge === null) {
    throw new RangeError(`Pearl loop cells are not adjacent: ${from}, ${to}`);
  }
  return edge;
}

const blackBoard = parsePearlLoopBoard(["B..", "...", "..."]);
const blackSatisfied = parsePearlLoopThreads(["┌─╴", "│・・", "╵・・"]);
const blackBroken = parsePearlLoopThreads(["┌┐・", "│╵・", "╵・・"]);
const blackOpened = parsePearlLoopThreads(["┌╴・", "│・・", "╵・・"]);

export const blackRuleExamples: readonly PearlLoopHowToPlayExample[] = [
  {
    id: "black-allowed",
    board: blackBoard,
    edgeStates: blackSatisfied,
    hints: [],
  },
  {
    id: "black-disallowed",
    board: blackBoard,
    edgeStates: blackBroken,
    hints: [
      {
        edgeStates: blackBroken,
        hint: { kind: "press", edge: findEdge(blackBoard, 1, 4) },
      },
      { edgeStates: blackOpened, hint: { kind: "trace", from: 1, to: 2 } },
    ],
  },
];

const whiteBoard = parsePearlLoopBoard(["...", "...", "W..", "...", "..."]);
const whiteSatisfied = parsePearlLoopThreads([
  "・・・",
  "┌╴・",
  "│・・",
  "│・・",
  "╵・・",
]);
const whiteBroken = parsePearlLoopThreads([
  "╷・・",
  "│・・",
  "│・・",
  "│・・",
  "╵・・",
]);
const whiteOpened = parsePearlLoopThreads([
  "・・・",
  "╷・・",
  "│・・",
  "│・・",
  "╵・・",
]);

export const whiteRuleExamples: readonly PearlLoopHowToPlayExample[] = [
  {
    id: "white-allowed",
    board: whiteBoard,
    edgeStates: whiteSatisfied,
    hints: [],
  },
  {
    id: "white-disallowed",
    board: whiteBoard,
    edgeStates: whiteBroken,
    hints: [
      {
        edgeStates: whiteBroken,
        hint: { kind: "press", edge: findEdge(whiteBoard, 0, 3) },
      },
      { edgeStates: whiteOpened, hint: { kind: "trace", from: 3, to: 4 } },
    ],
  },
];

const loopBoard = parsePearlLoopBoard([".W.", "...", "...", ".W."]);
const oneLoop = parsePearlLoopThreads(["┌─┐", "│・│", "│・│", "└─┘"]);
const branchedLoop = parsePearlLoopThreads(["┌─┐", "├╴│", "│・│", "└─┘"]);

export const loopRuleExamples: readonly PearlLoopHowToPlayExample[] = [
  { id: "loop-allowed", board: loopBoard, edgeStates: oneLoop, hints: [] },
  {
    id: "loop-disallowed",
    board: loopBoard,
    edgeStates: parsePearlLoopThreads(["┌─┐", "│・│", "└─┘", "・・・"]),
    hints: [],
  },
];

export const branchRuleExamples: readonly PearlLoopHowToPlayExample[] = [
  { id: "branch-allowed", board: loopBoard, edgeStates: oneLoop, hints: [] },
  {
    id: "branch-disallowed",
    board: loopBoard,
    edgeStates: branchedLoop,
    hints: [
      {
        edgeStates: branchedLoop,
        hint: { kind: "press", edge: findEdge(loopBoard, 3, 4) },
      },
    ],
  },
];

const leftoverBoard = parsePearlLoopBoard(["B...", "....", ".W.."]);
const leftoverThreads = parsePearlLoopThreads(["┌─┐╷", "│・│╵", "└─┘・"]);

export const leftoverRuleExample: PearlLoopHowToPlayExample = {
  id: "leftover",
  board: leftoverBoard,
  edgeStates: leftoverThreads,
  hints: [
    {
      edgeStates: leftoverThreads,
      hint: { kind: "press", edge: findEdge(leftoverBoard, 3, 7) },
    },
  ],
};

const operationBoard = parsePearlLoopBoard(["W..B", "...."]);
const blankOperation = createEmptyPearlLoopEdgeStates(operationBoard);
const shortThread = parsePearlLoopThreads(["・・・・", "╶─╴・"]);
const longThread = parsePearlLoopThreads(["・・・・", "╶──╴"]);
const middleEdge = findEdge(operationBoard, 5, 6);

export const drawOperationExample: PearlLoopHowToPlayExample = {
  id: "draw",
  board: operationBoard,
  edgeStates: blankOperation,
  hints: [
    { edgeStates: blankOperation, hint: { kind: "trace", from: 4, to: 6 } },
  ],
};

export const extendOperationExample: PearlLoopHowToPlayExample = {
  id: "extend",
  board: operationBoard,
  edgeStates: shortThread,
  hints: [{ edgeStates: shortThread, hint: { kind: "trace", from: 4, to: 7 } }],
};

export const eraseOperationExample: PearlLoopHowToPlayExample = {
  id: "erase",
  board: operationBoard,
  edgeStates: longThread,
  hints: [{ edgeStates: longThread, hint: { kind: "trace", from: 5, to: 7 } }],
};

export const removeOperationExample: PearlLoopHowToPlayExample = {
  id: "remove",
  board: operationBoard,
  edgeStates: longThread,
  hints: [
    { edgeStates: longThread, hint: { kind: "press", edge: middleEdge } },
  ],
};

export const crossOperationExample: PearlLoopHowToPlayExample = {
  id: "cross",
  board: operationBoard,
  edgeStates: blankOperation,
  hints: [blankOperation, blankOperation.with(middleEdge, "cross")].map(
    (edgeStates) => ({ edgeStates, hint: { kind: "press", edge: middleEdge } }),
  ),
};

export const pearlLoopHowToPlayExamples: readonly PearlLoopHowToPlayExample[] =
  [
    ...blackRuleExamples,
    ...whiteRuleExamples,
    ...loopRuleExamples,
    ...branchRuleExamples,
    leftoverRuleExample,
    drawOperationExample,
    extendOperationExample,
    eraseOperationExample,
    removeOperationExample,
    crossOperationExample,
  ];

export type PearlLoopGoalFigure = {
  board: PearlLoopBoard;
  edgeStates: PearlLoopEdgeStates;
};

const goalBoard = parsePearlLoopBoard(["B....", "..W..", ".W...", "....B"]);
const goalEdgeStates = parsePearlLoopThreads([
  "┌───┐",
  "│┌─┐│",
  "││┌┘│",
  "└┘└─┘",
]);
const goalLoopCells = findPearlLoopOnlyLoop(goalBoard, goalEdgeStates) ?? [];

export const goalThreadCount = goalLoopCells.length;

/** 答えの輪を、左上の真珠からたどって `drawnCount` 本だけ引いた盤面。 */
export function createGoalFigure(drawnCount: number): PearlLoopGoalFigure {
  const edgeStates = goalLoopCells
    .slice(0, drawnCount)
    .reduce(function drawNext(drawn, cell, order) {
      const next = goalLoopCells[(order + 1) % goalLoopCells.length] ?? cell;
      return drawn.with(findEdge(goalBoard, cell, next), "thread");
    }, createEmptyPearlLoopEdgeStates(goalBoard));
  return { board: goalBoard, edgeStates };
}
