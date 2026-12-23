import {
  type LineConnectBoard,
  parseLineConnectBoard,
} from "@/games/line-connect/puzzle/board";

/** 次に押すマスか、なぞって通るマス。なぞり始める所は、`traceFrom` が無ければ選んでいる先端。 */
export type LineConnectHowToPlayHint =
  | number
  | { traceFrom?: number; traceTo: number };

/** 盤面を1回なぞる間に通るマス。1マスだけなら、押す操作。 */
export type LineConnectHowToPlayStroke = readonly number[];

export type LineConnectHowToPlayExample = {
  board: LineConnectBoard;
  /** まっさらな盤面を、最初の姿にするまでの操作。 */
  strokes: readonly LineConnectHowToPlayStroke[];
  hints: readonly LineConnectHowToPlayHint[];
};

export function getLineConnectHowToPlayHintCell(
  hint: LineConnectHowToPlayHint,
): number {
  return typeof hint === "number" ? hint : hint.traceTo;
}

export const goalFigure = {
  board: parseLineConnectBoard([
    ".....A",
    ".BC.D.",
    "A.....",
    ".E.DC.",
    ".E....",
    ".....B",
  ]),
  routes: [
    [5, 4, 3, 2, 1, 0, 6, 12],
    [7, 13, 14, 20, 26, 32, 33, 34, 35],
    [8, 9, 15, 16, 22],
    [10, 11, 17, 23, 29, 28, 27, 21],
    [19, 18, 24, 30, 31, 25],
  ],
} as const satisfies {
  board: LineConnectBoard;
  routes: readonly (readonly number[])[];
};

const smallBoard = parseLineConnectBoard(["A..", "..A", "B.B"]);

export const connectRuleExample: LineConnectHowToPlayExample = {
  board: parseLineConnectBoard(["A.B", "..A", ".B."]),
  strokes: [[0, 3, 4]],
  hints: [5],
};

export const coverageRuleExamples = {
  covered: {
    board: smallBoard,
    strokes: [
      [0, 3, 4, 1, 2, 5],
      [6, 7, 8],
    ],
    hints: [],
  },
  // 押すだけでも引き直せるよう、埋める道筋が、始めの線と違うマスへ進む形にする。
  uncovered: {
    board: smallBoard,
    strokes: [
      [0, 1, 2, 5],
      [6, 7, 8],
    ],
    hints: [0, 3, 4, 1, 2, 5],
  },
} as const satisfies Record<string, LineConnectHowToPlayExample>;

// 手がかりは2の線をよけて進み、同じ長さで2の線を横切る道筋も試せる。
export const crossingRuleExample: LineConnectHowToPlayExample = {
  board: parseLineConnectBoard(["B.A", "B..", "A.."]),
  strokes: [
    [0, 1, 4, 3],
    [2, 5],
  ],
  hints: [{ traceTo: 8 }, { traceTo: 7 }, { traceTo: 6 }],
};

// 押すと選び直し、なぞると横切ることを、同じ線の上で続けて見せる。
export const pressLineOperationExample: LineConnectHowToPlayExample = {
  board: parseLineConnectBoard([".A.", "B.B", ".A."]),
  strokes: [[3, 4, 5], [1]],
  hints: [4, { traceFrom: 1, traceTo: 4 }],
};

export const drawOperationExample: LineConnectHowToPlayExample = {
  board: smallBoard,
  strokes: [[0]],
  hints: [{ traceTo: 1 }, { traceTo: 4 }, { traceTo: 1 }],
};

// 線の先どうしが隣り合うだけの姿から始め、もう1マス進めるとつながる所を見せる。
export const joinOperationExample: LineConnectHowToPlayExample = {
  board: smallBoard,
  strokes: [
    [5, 4],
    [0, 3],
  ],
  hints: [{ traceTo: 4 }],
};

export const redrawOperationExample: LineConnectHowToPlayExample = {
  board: smallBoard,
  strokes: [[0, 1, 2]],
  hints: [{ traceFrom: 1, traceTo: 4 }, { traceTo: 5 }],
};

export const bastingExamples = {
  draw: {
    board: smallBoard,
    strokes: [],
    hints: [{ traceFrom: 1, traceTo: 4 }, { traceTo: 3 }],
  },
  join: {
    board: smallBoard,
    strokes: [
      [4, 1, 2],
      [0, 3],
    ],
    hints: [{ traceTo: 4 }, { traceTo: 5 }],
  },
  // 引いた直後は選ばれたままなので、2の線をつないで選びを外しておく。
  remove: {
    board: smallBoard,
    strokes: [
      [1, 4, 3],
      [6, 7, 8],
    ],
    hints: [4, 4],
  },
} as const satisfies Record<string, LineConnectHowToPlayExample>;

export type LineConnectHowToPlayFlowStep =
  | { kind: "trace"; cells: LineConnectHowToPlayStroke }
  | { kind: "undo" };

export type LineConnectHowToPlayRerouteFlow = {
  board: LineConnectBoard;
  strokes: readonly LineConnectHowToPlayStroke[];
  steps: readonly LineConnectHowToPlayFlowStep[];
};

const rerouteStart = {
  board: parseLineConnectBoard(["A.", ".A", "BB"]),
  strokes: [[0, 1, 3]],
} as const;

export const rerouteFlows = {
  same: {
    ...rerouteStart,
    steps: [
      { kind: "trace", cells: [3, 1] },
      { kind: "trace", cells: [1, 0] },
    ],
  },
  different: {
    ...rerouteStart,
    steps: [
      { kind: "trace", cells: [3, 1] },
      { kind: "trace", cells: [0, 2, 3] },
    ],
  },
  undo: {
    ...rerouteStart,
    steps: [{ kind: "undo" }, { kind: "trace", cells: [0, 2, 3] }],
  },
} as const satisfies Record<string, LineConnectHowToPlayRerouteFlow>;
