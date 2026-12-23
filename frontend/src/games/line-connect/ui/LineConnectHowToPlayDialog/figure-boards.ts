import {
  type LineConnectBoard,
  parseLineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import type { LineConnectLines } from "@/games/line-connect/puzzle/state";
import type { LineConnectGrip } from "@/games/line-connect/puzzle/transitions";

export const howToPlayBoard: LineConnectBoard = parseLineConnectBoard([
  "A..A",
  "B...",
  "..C.",
  ".CB.",
]);

const line1 = [0, 1, 2, 3];
const line2 = [4, 5, 6, 7, 11, 15, 14];
const line3 = [10, 9, 8, 12, 13];
const shortLine3 = [10, 9, 13];

export const goalLines: LineConnectLines = [line1, line2, line3];

export type LineConnectHowToPlayFigure = {
  lines: LineConnectLines;
  heldGrip?: LineConnectGrip;
};

export const connectFigure: LineConnectHowToPlayFigure = {
  lines: [line1, [], []],
};

export const cutFigures = {
  before: { lines: [line1, [4, 5, 9, 8], []] },
  after: { lines: [line1, [4, 5], shortLine3] },
} as const satisfies Record<string, LineConnectHowToPlayFigure>;

export const coverageFigures = {
  leftover: { lines: [line1, line2, shortLine3] },
  covered: { lines: goalLines },
} as const satisfies Record<string, LineConnectHowToPlayFigure>;

export const drawFigure: LineConnectHowToPlayFigure = {
  lines: [line1, [4, 5, 6, 7], []],
  heldGrip: { line: 1, path: [4, 5, 6, 7] },
};
