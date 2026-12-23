import type { LineConnectBastings } from "@/games/line-connect/puzzle/basting";
import {
  type LineConnectBoard,
  parseLineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import type { LineConnectHeldHead } from "@/games/line-connect/puzzle/drawing";
import {
  createConnectedLineConnectLine,
  type LineConnectLine,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";

export const howToPlayBoard: LineConnectBoard = parseLineConnectBoard([
  "A..A",
  "B...",
  "..C.",
  ".CB.",
]);

const route1 = [0, 1, 2, 3];
const route2 = [4, 5, 6, 7, 11, 15, 14];
const route3 = [10, 9, 8, 12, 13];
const line1 = createConnectedLineConnectLine(route1);
const line2 = createConnectedLineConnectLine(route2);
const shortLine3 = createConnectedLineConnectLine([10, 9, 13]);
const emptyLine: LineConnectLine = [[], []];

export const goalLines: LineConnectLines = [
  line1,
  line2,
  createConnectedLineConnectLine(route3),
];

export type LineConnectHowToPlayFigure = {
  lines: LineConnectLines;
  bastings?: LineConnectBastings;
  heldHead?: LineConnectHeldHead;
};

export const connectFigure: LineConnectHowToPlayFigure = {
  lines: [line1, emptyLine, emptyLine],
};

export const cutFigures = {
  before: { lines: [line1, line2, emptyLine] },
  after: {
    lines: [
      line1,
      [
        [4, 5, 6, 7],
        [14, 15],
      ],
      [[10, 11], []],
    ],
    heldHead: { line: 2, cell: 11 },
  },
} as const satisfies Record<string, LineConnectHowToPlayFigure>;

export const coverageFigures = {
  leftover: { lines: [line1, line2, shortLine3] },
  covered: { lines: goalLines },
} as const satisfies Record<string, LineConnectHowToPlayFigure>;

export const drawFigure: LineConnectHowToPlayFigure = {
  lines: [
    line1,
    [
      [4, 5, 6],
      [14, 15],
    ],
    emptyLine,
  ],
  heldHead: { line: 1, cell: 6 },
};

export const bastingFigure: LineConnectHowToPlayFigure = {
  lines: [line1, emptyLine, emptyLine],
  bastings: [[5, 6, 7, 11, 15]],
};
