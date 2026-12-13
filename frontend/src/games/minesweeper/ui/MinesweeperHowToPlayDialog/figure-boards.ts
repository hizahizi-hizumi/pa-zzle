import type {
  MinesweeperExampleMove,
  MinesweeperHowToPlayFigureRows,
} from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/example-board";

export const goalFigure = [
  "*.......*",
  "..*..*...",
  ".........",
  "....*....",
  ".......*.",
  "*.....ooo",
  ".....*ooo",
  "...*ooooo",
  "....ooooo",
] as const satisfies MinesweeperHowToPlayFigureRows;

export type MinesweeperHowToPlayExample = {
  rows: MinesweeperHowToPlayFigureRows;
  moves: readonly MinesweeperExampleMove[];
};

export const numberRuleExample = {
  rows: ["o**.", "ooo."],
  moves: [
    { cellIndex: 3, action: "reveal" },
    { cellIndex: 7, action: "reveal" },
  ],
} as const satisfies MinesweeperHowToPlayExample;

export const mineCountRuleExample = {
  rows: ["..o", ".*o", "ooo"],
  moves: [
    { cellIndex: 0, action: "reveal" },
    { cellIndex: 1, action: "reveal" },
    { cellIndex: 3, action: "reveal" },
  ],
} as const satisfies MinesweeperHowToPlayExample;

export const completionRuleExample = {
  rows: ["oxF.", "oooo"],
  moves: [{ cellIndex: 3, action: "reveal" }],
} as const satisfies MinesweeperHowToPlayExample;

export const revealOperationExample = {
  rows: ["*.*.", "....", "...."],
  moves: [{ cellIndex: 11, action: "reveal" }],
} as const satisfies MinesweeperHowToPlayExample;

export const chordOperationExample = {
  rows: [".F.*", ".o.."],
  moves: [{ cellIndex: 5, action: "chord" }],
} as const satisfies MinesweeperHowToPlayExample;

export const flagOperationExample = {
  rows: ["*..", "..*"],
  moves: [{ cellIndex: 1, action: "flag" }],
} as const satisfies MinesweeperHowToPlayExample;

export const mistakeCountStart = [
  "*.*",
  "fof",
] as const satisfies MinesweeperHowToPlayFigureRows;

export const mistakeCountMoves = {
  mine: { cellIndex: 0, action: "reveal" },
  chord: { cellIndex: 4, action: "chord" },
} as const satisfies Record<string, MinesweeperMistakeCountMove>;

export type MinesweeperMistakeCountMove = MinesweeperExampleMove & {
  action: "reveal" | "chord";
};
