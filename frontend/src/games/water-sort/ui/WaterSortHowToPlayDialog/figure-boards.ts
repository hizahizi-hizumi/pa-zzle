import type {
  WaterSortMove,
  WaterSortState,
} from "@/games/water-sort/puzzle/state";

const RED = 0;
const BLUE = 1;
const GREEN = 2;

export const goalFigure = {
  start: [
    [BLUE, BLUE, GREEN, GREEN],
    [RED, RED, BLUE, BLUE],
    [GREEN, GREEN, RED, RED],
    [],
    [],
  ],
  moves: [
    { sourceBottleIndex: 0, destinationBottleIndex: 3 },
    { sourceBottleIndex: 2, destinationBottleIndex: 4 },
    { sourceBottleIndex: 1, destinationBottleIndex: 0 },
    { sourceBottleIndex: 3, destinationBottleIndex: 2 },
    { sourceBottleIndex: 4, destinationBottleIndex: 1 },
  ],
} as const satisfies { start: WaterSortState; moves: readonly WaterSortMove[] };

export type WaterSortHowToPlayExample = {
  bottles: WaterSortState;
  selectedBottleIndex?: number;
};

export const exampleMove = {
  sourceBottleIndex: 0,
  destinationBottleIndex: 1,
} as const satisfies WaterSortMove;

export const pourDestinationExample = {
  bottles: [
    [BLUE, RED],
    [GREEN, RED],
    [GREEN, BLUE],
    [],
    [BLUE, GREEN, RED, RED],
  ],
  selectedBottleIndex: 0,
} as const satisfies WaterSortHowToPlayExample;

export const amountRuleExamples = [
  {
    bottles: [[BLUE, RED, RED], []],
  },
  {
    bottles: [
      [BLUE, RED, RED],
      [GREEN, GREEN, RED],
    ],
  },
] as const satisfies readonly WaterSortHowToPlayExample[];

export const completeRuleExamples = [
  {
    bottles: [[BLUE, RED, RED, RED], []],
  },
  {
    bottles: [[RED, RED, RED, RED], []],
  },
] as const satisfies readonly WaterSortHowToPlayExample[];

export const destinationRuleExamples = [
  {
    bottles: [
      [BLUE, RED],
      [GREEN, RED],
    ],
  },
  {
    bottles: [
      [BLUE, RED],
      [GREEN, BLUE],
    ],
  },
] as const satisfies readonly WaterSortHowToPlayExample[];

export const pourOperationExample = {
  bottles: [[BLUE, RED, RED], []],
} as const satisfies WaterSortHowToPlayExample;

export type WaterSortHowToPlayFrame = {
  bottles: WaterSortState;
  selectedBottleIndex?: number;
};

export type WaterSortHowToPlayFlowStep =
  | { kind: "pour"; moves: readonly WaterSortMove[] }
  | { kind: "undo" }
  | { kind: "restart" };

export type WaterSortHowToPlayBacktrackFigure = {
  frames: readonly WaterSortHowToPlayFrame[];
  steps: readonly WaterSortHowToPlayFlowStep[];
  backtrackMoveCount: number;
};

/**
 * 手戻りの流れの、始まりの盤面。2つの流れを同じ盤面から始め、操作の違いだけを見比べられるようにする。
 * ボトル2本の盤面には、1手では作れず2手で作れる姿が無いので、3本にする。
 */
const backtrackStart = [
  [BLUE, RED],
  [RED, BLUE],
  [],
] as const satisfies WaterSortState;

export const backtrackFigures = {
  undo: {
    frames: [
      { bottles: backtrackStart, selectedBottleIndex: 0 },
      { bottles: [[BLUE], [RED, BLUE], [RED]] },
      { bottles: backtrackStart },
    ],
    steps: [
      {
        kind: "pour",
        moves: [{ sourceBottleIndex: 0, destinationBottleIndex: 2 }],
      },
      { kind: "undo" },
    ],
    backtrackMoveCount: 1,
  },
  restart: {
    frames: [
      { bottles: backtrackStart, selectedBottleIndex: 0 },
      { bottles: [[BLUE, BLUE], [RED], [RED]] },
      { bottles: backtrackStart },
    ],
    steps: [
      {
        kind: "pour",
        moves: [
          { sourceBottleIndex: 0, destinationBottleIndex: 2 },
          { sourceBottleIndex: 1, destinationBottleIndex: 0 },
        ],
      },
      { kind: "restart" },
    ],
    backtrackMoveCount: 2,
  },
} as const satisfies Record<string, WaterSortHowToPlayBacktrackFigure>;

export const deadlockFigure = {
  bottles: [
    [RED, RED, GREEN, GREEN],
    [BLUE, GREEN, BLUE, GREEN],
    [BLUE, BLUE],
    [RED, RED],
  ],
} as const satisfies WaterSortHowToPlayFrame;
