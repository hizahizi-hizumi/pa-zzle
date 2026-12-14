import {
  type HitofudePuzzleBoard,
  parseHitofudePuzzleBoard,
} from "@/games/hitofude-puzzle/puzzle/board";

export type HitofudePuzzleHowToPlayExample = {
  board: HitofudePuzzleBoard;
  path: readonly number[];
  hints: readonly HitofudePuzzleHowToPlayHint[];
  visibleColumns?: number;
};

export type HitofudePuzzleHowToPlayHint = number | { traceTo: number };

export function getHitofudePuzzleHowToPlayHintCell(
  hint: HitofudePuzzleHowToPlayHint,
): number {
  return typeof hint === "number" ? hint : hint.traceTo;
}

export type HitofudePuzzleHowToPlayExamplePair = readonly [
  HitofudePuzzleHowToPlayExample,
  HitofudePuzzleHowToPlayExample,
];

const openBoard = parseHitofudePuzzleBoard(["S . .", ". . .", ". . ."]);

export const goalFigure = {
  board: parseHitofudePuzzleBoard([
    ". . . . . . . .",
    ". # . . . . # .",
    ". . . . . . . .",
    ". . . . . . # #",
    "S . . . # . . .",
    ". . # . . . . .",
    "# . . . . . . .",
    ". . . . # . . .",
  ]),
  solution: [
    32, 40, 41, 33, 34, 26, 18, 17, 25, 24, 16, 8, 0, 1, 2, 10, 11, 3, 4, 12,
    13, 5, 6, 7, 15, 23, 22, 21, 29, 28, 20, 19, 27, 35, 43, 44, 45, 37, 38, 39,
    47, 46, 54, 55, 63, 62, 61, 53, 52, 51, 59, 58, 50, 49, 57, 56,
  ],
} as const satisfies {
  board: HitofudePuzzleBoard;
  solution: readonly number[];
};

// 曲がり角でなく通過済みと見分けやすいマスを置き、押すと戻るマスは手がかりにしない。
export const onceRuleExample: HitofudePuzzleHowToPlayExample = {
  board: parseHitofudePuzzleBoard([". . .", ". . .", "S . ."]),
  path: [6, 7, 8, 5, 4],
  hints: [3],
};

// 3×3では内側の穴を置けるのは中央だけなので、先端を中央にした例とは揃えられない。
export const holeRuleExample: HitofudePuzzleHowToPlayExample = {
  board: parseHitofudePuzzleBoard(["S . .", ". # .", ". . ."]),
  path: [0, 1, 2, 5, 8, 7],
  hints: [4],
};

const shortNotchedBoard = parseHitofudePuzzleBoard([". . #", ". S #", ". # #"]);

export const allCellsRuleExamples: HitofudePuzzleHowToPlayExamplePair = [
  {
    board: shortNotchedBoard,
    path: [4, 1, 0, 3, 6],
    hints: [],
    visibleColumns: 2,
  },
  {
    board: shortNotchedBoard,
    path: [4, 3, 0, 1],
    hints: [],
    visibleColumns: 2,
  },
];

// 押して戻す操作の例と区別するため、戻る手はなぞりだけで進める。
export const extendOperationExample: HitofudePuzzleHowToPlayExample = {
  board: parseHitofudePuzzleBoard([". . .", ". S .", ". . ."]),
  path: [4],
  hints: [1, 0, 3, { traceTo: 0 }],
};

export const rewindOperationExample: HitofudePuzzleHowToPlayExample = {
  board: openBoard,
  path: [0, 1, 2, 5, 4, 3],
  hints: [1, 4, 3, 6, 7, 8, 5, 2],
};

const backtrackBoard = parseHitofudePuzzleBoard(["S .", ". ."]);

export type HitofudePuzzleHowToPlayFlowStep =
  | { kind: "press"; cell: number }
  | { kind: "trace"; cells: readonly number[] }
  | { kind: "pressAndTrace"; cell: number; cells: readonly number[] }
  | { kind: "undo" };

export type HitofudePuzzleHowToPlayBacktrackFlow = {
  board: HitofudePuzzleBoard;
  start: readonly number[];
  steps: readonly HitofudePuzzleHowToPlayFlowStep[];
};

const backtrackStart = [0, 1, 3];

export const backtrackFlows = {
  same: {
    board: backtrackBoard,
    start: backtrackStart,
    steps: [
      { kind: "press", cell: 1 },
      { kind: "trace", cells: [3] },
    ],
  },
  different: {
    board: backtrackBoard,
    start: backtrackStart,
    steps: [
      { kind: "press", cell: 0 },
      { kind: "trace", cells: [2] },
    ],
  },
  undo: {
    board: backtrackBoard,
    start: backtrackStart,
    steps: [{ kind: "pressAndTrace", cell: 0, cells: [2] }, { kind: "undo" }],
  },
} as const satisfies Record<string, HitofudePuzzleHowToPlayBacktrackFlow>;
