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

export type LoopPuzzleFigureState = {
  board: LoopPuzzleBoard;
  edgeStates: LoopPuzzleEdgeStates;
};

export type LoopPuzzleRuleFigure = LoopPuzzleFigureState & {
  id: string;
  label: string;
  verdict: "allowed" | "disallowed";
};

const blankBoard = parseLoopPuzzleBoard(["...", "..."]);
const clueBoard = parseLoopPuzzleBoard([".2.", "..."]);
const singleClueBoard = parseLoopPuzzleBoard(["2"]);

const oneLoop = createLoopPuzzleEnclosingLines(blankBoard, [0, 1, 4]);
const twoLoops = createLoopPuzzleEnclosingLines(blankBoard, [0, 5]);
/** 2列目の点から下へ延びる縦の線。 */
const middleVerticalEdge = 14;

export const loopFigures: readonly LoopPuzzleRuleFigure[] = [
  {
    id: "one-loop",
    label: "1つの輪",
    verdict: "allowed",
    board: blankBoard,
    edgeStates: oneLoop,
  },
  {
    id: "two-loops",
    label: "輪が2つ",
    verdict: "disallowed",
    board: blankBoard,
    edgeStates: twoLoops,
  },
];

export const pathFigures: readonly LoopPuzzleRuleFigure[] = [
  {
    id: "branching",
    label: "枝分かれ",
    verdict: "disallowed",
    board: blankBoard,
    edgeStates: createLoopPuzzleEnclosingLines(blankBoard, [0, 1, 2, 3, 4, 5])
      .with(10, "line")
      .with(middleVerticalEdge, "line"),
  },
  {
    id: "dead-end",
    label: "行き止まり",
    verdict: "disallowed",
    board: blankBoard,
    edgeStates: oneLoop.with(0, null),
  },
];

export const clueFigures: readonly LoopPuzzleRuleFigure[] = [
  {
    id: "exact",
    label: "2本でちょうど",
    verdict: "allowed",
    board: clueBoard,
    edgeStates: createLoopPuzzleEnclosingLines(clueBoard, [0, 1, 4]),
  },
  {
    id: "over",
    label: "3本で多すぎ",
    verdict: "disallowed",
    board: clueBoard,
    edgeStates: createLoopPuzzleEnclosingLines(clueBoard, [1]).with(1, null),
  },
];

export const cycleFigures: readonly LoopPuzzleFigureState[] = (
  [null, "line", "cross"] as const satisfies readonly LoopPuzzleEdgeState[]
).map((state) => ({
  board: singleClueBoard,
  edgeStates: createEmptyLoopPuzzleEdgeStates(singleClueBoard).with(0, state),
}));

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
