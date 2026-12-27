import {
  type BridgesBoard,
  getBridgesNetwork,
  parseBridgesBoard,
} from "@/games/bridges/puzzle/board";
import type { BridgeCount } from "@/games/bridges/puzzle/state";

export type BridgesHowToPlayHint =
  | { kind: "edge"; edge: number }
  | { kind: "drag"; edge: number; island: number }
  | { kind: "select"; island: number }
  | { kind: "pair"; edge: number; island: number }
  | { kind: "backward"; edge: number }
  | { kind: "crossing"; edges: readonly [number, number] };

export type BridgesHowToPlayExample = {
  board: BridgesBoard;
  bridges: readonly BridgeCount[];
  hints: readonly BridgesHowToPlayHint[];
  markedIsland?: number;
};

export type BridgesHowToPlayExamplePair = readonly [
  BridgesHowToPlayExample,
  BridgesHowToPlayExample,
];

type CellPosition = readonly [row: number, column: number];

function findIsland(board: BridgesBoard, [row, column]: CellPosition): number {
  const island = board.islands.findIndex(
    (candidate) => candidate.row === row && candidate.column === column,
  );
  if (island < 0) {
    throw new RangeError(`No Bridges island at ${row}:${column}`);
  }
  return island;
}

function findEdge(
  board: BridgesBoard,
  from: CellPosition,
  to: CellPosition,
): number {
  const fromIsland = findIsland(board, from);
  const toIsland = findIsland(board, to);
  const edge = getBridgesNetwork(board).edges.findIndex(
    (candidate) =>
      (candidate.from === fromIsland && candidate.to === toIsland) ||
      (candidate.from === toIsland && candidate.to === fromIsland),
  );
  if (edge < 0) {
    throw new RangeError("No Bridges edge between the islands");
  }
  return edge;
}

function placeBridges(
  board: BridgesBoard,
  placed: readonly (readonly [CellPosition, CellPosition, BridgeCount])[],
): BridgeCount[] {
  const bridges = getBridgesNetwork(board).edges.map((): BridgeCount => 0);
  for (const [from, to, count] of placed) {
    bridges[findEdge(board, from, to)] = count;
  }
  return bridges;
}

/** レベル1の問題集から選んだ盤面。最後の橋で全島がつながる順に架けて、完成の光へつなぐ。 */
const goalBoard = parseBridgesBoard([
  "1.....2",
  "..4..2.",
  ".......",
  "4.8..3.",
  ".......",
  "..4..3.",
  "2.....3",
]);

const goalSteps = (
  [
    [[0, 0], [3, 0], 1],
    [[3, 0], [3, 2], 2],
    [[3, 0], [6, 0], 1],
    [[3, 2], [1, 2], 2],
    [[1, 2], [1, 5], 2],
    [[3, 2], [3, 5], 2],
    [[3, 2], [5, 2], 2],
    [[3, 5], [5, 5], 1],
    [[5, 2], [5, 5], 2],
    [[0, 6], [6, 6], 2],
    [[6, 0], [6, 6], 1],
  ] as const
).map(([from, to, count]) => ({
  edge: findEdge(goalBoard, from, to),
  count: count as BridgeCount,
}));

export const goalFigure = {
  board: goalBoard,
  steps: goalSteps,
} as const satisfies {
  board: BridgesBoard;
  steps: readonly { edge: number; count: BridgeCount }[];
};

/** 不足・ちょうど・超過を一つの盤面で見比べられる例を選ぶ。 */
const countBoard = parseBridgesBoard(["2.3", "...", "..1"]);

export const countRuleExamples: BridgesHowToPlayExamplePair = [
  {
    board: countBoard,
    bridges: placeBridges(countBoard, [
      [[0, 0], [0, 2], 2],
      [[0, 2], [2, 2], 1],
    ]),
    hints: [],
  },
  {
    board: countBoard,
    bridges: placeBridges(countBoard, [
      [[0, 0], [0, 2], 1],
      [[0, 2], [2, 2], 2],
    ]),
    hints: [],
  },
];

/** 全島の数字がちょうどでも分断されることを見せるための例。 */
const connectionBoard = parseBridgesBoard(["2.2", "...", "2.2"]);

export const connectionRuleExamples: BridgesHowToPlayExamplePair = [
  {
    board: connectionBoard,
    bridges: placeBridges(connectionBoard, [
      [[0, 0], [0, 2], 1],
      [[0, 0], [2, 0], 1],
      [[0, 2], [2, 2], 1],
      [[2, 0], [2, 2], 1],
    ]),
    hints: [],
  },
  {
    board: connectionBoard,
    bridges: placeBridges(connectionBoard, [
      [[0, 0], [0, 2], 2],
      [[2, 0], [2, 2], 2],
    ]),
    hints: [],
  },
];

/** 交差以外の違反が混ざらないように島の数字を選ぶ。 */
const crossingBoard = parseBridgesBoard([
  ".1.2",
  "....",
  "1..3",
  "....",
  ".1.2",
]);

export const crossingRuleExample: BridgesHowToPlayExample = {
  board: crossingBoard,
  bridges: placeBridges(crossingBoard, [[[2, 0], [2, 3], 1]]),
  hints: [{ kind: "edge", edge: findEdge(crossingBoard, [0, 1], [4, 1]) }],
  markedIsland: findIsland(crossingBoard, [0, 1]),
};

/** 操作の途中で完成や超過にならない盤面を選ぶ。 */
const operationBoard = parseBridgesBoard(["3.2", "...", "1.."]);
const operationEdge = findEdge(operationBoard, [0, 0], [0, 2]);
const operationEmptyBridges = placeBridges(operationBoard, []);

export const cycleOperationExample: BridgesHowToPlayExample = {
  board: operationBoard,
  bridges: operationEmptyBridges,
  hints: [
    { kind: "edge", edge: operationEdge },
    { kind: "edge", edge: operationEdge },
    { kind: "edge", edge: operationEdge },
  ],
};

export const backwardCycleOperationExample: BridgesHowToPlayExample = {
  board: operationBoard,
  bridges: operationEmptyBridges,
  hints: [
    { kind: "backward", edge: operationEdge },
    { kind: "backward", edge: operationEdge },
    { kind: "backward", edge: operationEdge },
  ],
};

/** 同じ盤面が続かないようにし、操作の途中では完成や超過にならない例を選ぶ。 */
const dragBoard = parseBridgesBoard(["2..", "...", "3.1"]);

export const dragOperationExample: BridgesHowToPlayExample = {
  board: dragBoard,
  bridges: placeBridges(dragBoard, []),
  hints: [
    {
      kind: "drag",
      edge: findEdge(dragBoard, [2, 0], [0, 0]),
      island: findIsland(dragBoard, [2, 0]),
    },
  ],
};

/** 操作の途中で完成や超過にならない盤面を選ぶ。 */
const pairBoard = parseBridgesBoard(["1.3", "...", "..2"]);

export const pairOperationExample: BridgesHowToPlayExample = {
  board: pairBoard,
  bridges: placeBridges(pairBoard, []),
  hints: [
    { kind: "select", island: findIsland(pairBoard, [0, 2]) },
    {
      kind: "pair",
      edge: findEdge(pairBoard, [0, 2], [2, 2]),
      island: findIsland(pairBoard, [2, 2]),
    },
  ],
};

const crossingOperationBoard = parseBridgesBoard([".1.", "1.1", ".1."]);

export const crossingOperationExample: BridgesHowToPlayExample = {
  board: crossingOperationBoard,
  bridges: placeBridges(crossingOperationBoard, []),
  hints: [
    {
      kind: "crossing",
      edges: [
        findEdge(crossingOperationBoard, [0, 1], [2, 1]),
        findEdge(crossingOperationBoard, [1, 0], [1, 2]),
      ],
    },
    {
      kind: "drag",
      edge: findEdge(crossingOperationBoard, [1, 0], [1, 2]),
      island: findIsland(crossingOperationBoard, [1, 0]),
    },
  ],
};
