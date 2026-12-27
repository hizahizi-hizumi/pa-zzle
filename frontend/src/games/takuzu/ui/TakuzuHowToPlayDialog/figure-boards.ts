import type { TakuzuCycleDirection } from "@/games/takuzu/puzzle/transitions";

/** `rows`: `A` / `B` は最初からある0 / 1、`a` / `b` は入れた0 / 1、`.` は空き。`pressedCells`: 触れる例では操作順、静止図では次のコマで押したマス。 */
export type TakuzuHowToPlayFigureBoard = {
  rows: readonly string[];
  pressedCells?: readonly number[];
  pressDirection?: TakuzuCycleDirection;
};

export type TakuzuHowToPlayViolation = "run" | "overfilled" | "duplicate";

export type TakuzuHowToPlayRuleExample =
  | {
      board: TakuzuHowToPlayFigureBoard;
      verdict: "allowed" | "incomplete";
    }
  | {
      board: TakuzuHowToPlayFigureBoard;
      verdict: "disallowed";
      violates: TakuzuHowToPlayViolation;
    };

export type TakuzuHowToPlayOperationFigures = {
  direction: TakuzuCycleDirection;
  steps: readonly TakuzuHowToPlayFigureBoard[];
};

export const goalFigure: TakuzuHowToPlayFigureBoard = {
  rows: [
    "BBaAbAAb",
    "baabbAAb",
    "aBbAabba",
    "AbaaBBab",
    "baBbaabA",
    "BabaAbab",
    "abaBbabA",
    "AAbBaBBa",
  ],
};

export const givenTileStrip: TakuzuHowToPlayFigureBoard = {
  rows: ["AaB"],
  pressedCells: [0],
};

export const runRuleExamples: readonly TakuzuHowToPlayRuleExample[] = [
  { board: { rows: ["bba"], pressedCells: [2] }, verdict: "allowed" },
  { board: { rows: ["a", "a", "a"] }, verdict: "disallowed", violates: "run" },
];

export const countRuleExamples: readonly TakuzuHowToPlayRuleExample[] = [
  { board: { rows: ["abbaabab"], pressedCells: [4] }, verdict: "allowed" },
  {
    board: { rows: ["aabaabab"] },
    verdict: "disallowed",
    violates: "overfilled",
  },
];

export const duplicateRuleExamples: readonly TakuzuHowToPlayRuleExample[] = [
  { board: { rows: ["abaabbab", "ababbaab"] }, verdict: "allowed" },
  {
    board: { rows: ["abaabbab", "ab.abb.b"], pressedCells: [10, 14] },
    verdict: "incomplete",
  },
];

export type TakuzuHowToPlayReplacementCountFigure = {
  frames: readonly TakuzuHowToPlayFigureBoard[];
  correctionCount: number;
};

export const replacementCountFigures = {
  uncounted: {
    frames: [
      { rows: [".."], pressedCells: [0] },
      { rows: ["a."], pressedCells: [0] },
      { rows: ["b."] },
    ],
    correctionCount: 0,
  },
  counted: {
    frames: [
      { rows: ["a."], pressedCells: [1] },
      { rows: ["aa"], pressedCells: [0] },
      { rows: ["ba"] },
    ],
    correctionCount: 1,
  },
} as const satisfies Record<string, TakuzuHowToPlayReplacementCountFigure>;

const cycleSteps = [{ rows: ["."] }, { rows: ["a"] }, { rows: ["b"] }];

export const cycleFigures: TakuzuHowToPlayOperationFigures = {
  direction: "forward",
  steps: cycleSteps,
};

export const backwardCycleFigures: TakuzuHowToPlayOperationFigures = {
  direction: "backward",
  steps: cycleSteps,
};

export const cycleTouchBoard: TakuzuHowToPlayFigureBoard = {
  rows: ["."],
  pressedCells: [0],
};

export const backwardCycleTouchBoard: TakuzuHowToPlayFigureBoard = {
  rows: ["."],
  pressedCells: [0],
  pressDirection: "backward",
};
