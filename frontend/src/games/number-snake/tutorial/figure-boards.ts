import {
  type NumberSnakeBoard,
  type NumberSnakeNumbers,
  parseNumberSnakeBoard,
  parseNumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";

export type NumberSnakeFigure = {
  board: NumberSnakeBoard;
  numbers: NumberSnakeNumbers;
};

/** 例が見せる次の操作。`trace` は、始めるマスから続けてなぞるマスまでを1つの操作とする。 */
export type NumberSnakeExampleHint =
  | { type: "press"; cellIndex: number }
  | { type: "select"; number: number }
  | { type: "trace"; cellIndices: readonly number[] };

/** 例の下に添える言葉の決め方。 */
export type NumberSnakeExampleTopic =
  | { type: "linked" }
  | { type: "filled" }
  | { type: "crossed" }
  /** 離れた数字が無い間は、`number` が `cellIndex` にある（`null` は盤面に無い）ことを `situation` で言う。 */
  | {
      type: "reddened";
      number: number;
      cellIndex: number | null;
      situation: string;
    }
  /** `place` で呼ぶマスに入る数字。 */
  | { type: "fitting"; cellIndex: number; place: string; number: number }
  /** `number` の前と次の数字を入れるマス。 */
  | { type: "neighboring"; number: number };

export type NumberSnakeExampleDefinition = NumberSnakeFigure & {
  hints: readonly NumberSnakeExampleHint[];
  topic?: NumberSnakeExampleTopic;
};

function createFigure(
  givenRows: readonly string[],
  numberRows: readonly string[] = givenRows,
): NumberSnakeFigure {
  return {
    board: parseNumberSnakeBoard(givenRows),
    numbers: parseNumberSnakeNumbers(numberRows),
  };
}

export const linkedExamples = {
  connected: {
    ...createFigure(["1 . .", ". . .", "9 . ."], ["1 2 3", ". . .", "9 . ."]),
    hints: [],
    topic: { type: "linked" },
  },
  separated: {
    ...createFigure(["1 . 3", ". . .", "9 . ."], ["1 . 3", ". . .", "9 . 2"]),
    hints: [
      { type: "press", cellIndex: 8 },
      { type: "press", cellIndex: 4 },
    ],
    topic: { type: "linked" },
  },
} as const satisfies Record<string, NumberSnakeExampleDefinition>;

const filledGivenRows = ["1 . 4", ". . .", "9 . 6"];

export const filledExamples = {
  unfilled: {
    ...createFigure(filledGivenRows, ["1 3 4", ". 2 5", "9 . 6"]),
    hints: [
      { type: "press", cellIndex: 7 },
      { type: "press", cellIndex: 3 },
    ],
    topic: { type: "filled" },
  },
  filled: {
    ...createFigure(filledGivenRows, ["1 3 4", "8 2 5", "9 7 6"]),
    hints: [],
    topic: { type: "filled" },
  },
} as const satisfies Record<string, NumberSnakeExampleDefinition>;

export const crossedExample: NumberSnakeExampleDefinition = {
  ...createFigure(["1 . 4", ". . .", ". . 9"], ["1 5 4", "6 2 3", ". . 9"]),
  hints: [],
  topic: { type: "crossed" },
};

export const reddenedExamples = {
  unplaced: {
    ...createFigure(["1 . .", ". . .", "9 . 3"]),
    hints: [{ type: "press", cellIndex: 1 }],
    topic: {
      type: "reddened",
      number: 2,
      cellIndex: null,
      situation: "2がまだ無い",
    },
  },
  misplaced: {
    ...createFigure(["1 2 .", "9 4 .", "8 7 6"], ["1 2 .", "9 4 3", "8 7 6"]),
    hints: [
      { type: "press", cellIndex: 5 },
      { type: "press", cellIndex: 2 },
      { type: "press", cellIndex: 5 },
    ],
    topic: {
      type: "reddened",
      number: 3,
      cellIndex: 5,
      situation: "3は赤くないが違うマス",
    },
  },
} as const satisfies Record<string, NumberSnakeExampleDefinition>;

export const fittingExample = {
  ...createFigure(["1 2 .", "5 . 8", "6 . 9"]),
  hints: [{ type: "press", cellIndex: 2 }],
  topic: { type: "fitting", cellIndex: 2, place: "右上", number: 3 },
} as const satisfies NumberSnakeExampleDefinition;

export const neighboringExamples = {
  enough: {
    ...createFigure(["1 2 .", ". 4 8", "6 . 9"]),
    hints: [],
    topic: { type: "neighboring", number: 6 },
  },
  short: {
    ...createFigure(["1 2 .", "6 . 9", ". 7 8"], ["1 2 4", "6 . 9", ". 7 8"]),
    hints: [
      { type: "press", cellIndex: 2 },
      { type: "press", cellIndex: 4 },
    ],
    topic: { type: "neighboring", number: 4 },
  },
} as const satisfies Record<string, NumberSnakeExampleDefinition>;

export const operationExamples = {
  place: {
    ...createFigure(["1 . 3", ". . 4", ". 8 9"]),
    hints: [
      { type: "select", number: 5 },
      { type: "press", cellIndex: 4 },
      { type: "press", cellIndex: 3 },
    ],
  },
  traceToLarger: {
    ...createFigure(["1 . .", ". . 5", "9 . 6"]),
    hints: [{ type: "trace", cellIndices: [0, 4, 1, 2] }],
  },
  traceToSmaller: {
    ...createFigure([". 5 9", ". . 4", "1 . 3"]),
    hints: [{ type: "trace", cellIndices: [2, 4, 3, 0] }],
  },
  remove: {
    ...createFigure(["1 . 3", "6 . 4", ". . 9"], ["1 . 3", "6 5 4", ". . 9"]),
    hints: [{ type: "press", cellIndex: 4 }],
  },
  selectNext: {
    ...createFigure(["1 . .", ". 5 4", ". 8 9"]),
    hints: [{ type: "press", cellIndex: 4 }],
  },
} as const satisfies Record<string, NumberSnakeExampleDefinition>;

export type NumberSnakeCorrectionStep =
  | { type: "press"; cellIndex: number }
  | { type: "undo" };

/** `steps` は、`start` の数字を小さい順に置いた後の操作。 */
export type NumberSnakeCorrectionFlow = {
  start: NumberSnakeFigure;
  steps: readonly NumberSnakeCorrectionStep[];
};

function pressCells(
  ...cellIndices: readonly number[]
): NumberSnakeCorrectionStep[] {
  return cellIndices.map((cellIndex) => ({ type: "press", cellIndex }));
}

/** どの流れも、4を置いたばかりの同じ盤面から始める。 */
const correctionStart = createFigure(
  ["1 . .", ". . .", ". . 9"],
  ["1 2 .", ". 3 .", ". 4 9"],
);

export const correctionFlows = {
  moved: { start: correctionStart, steps: pressCells(1, 3) },
  movedTogether: { start: correctionStart, steps: pressCells(1, 4, 6, 3) },
  returned: { start: correctionStart, steps: pressCells(1, 1) },
  movedAtOnce: { start: correctionStart, steps: pressCells(7, 5) },
  undoneAndReturned: {
    start: correctionStart,
    steps: [{ type: "undo" }, { type: "undo" }, ...pressCells(4)],
  },
  undoneAndMoved: {
    start: correctionStart,
    steps: [{ type: "undo" }, { type: "undo" }, ...pressCells(5)],
  },
} as const satisfies Record<string, NumberSnakeCorrectionFlow>;

const goalFigure = createFigure(
  [". 6 8 .", ". . 16 .", "3 15 11 13", ". 1 . ."],
  ["5 6 8 9", "4 7 16 10", "3 15 11 13", "2 1 14 12"],
);

const goalPlacedNumbers = goalFigure.numbers
  .filter((number) => !goalFigure.board.givens.includes(number))
  .sort((left, right) => (left ?? 0) - (right ?? 0));

export const goalPlacementCount = goalPlacedNumbers.length;

/** 小さい数字から `placedCount` 個まで置いた、ゴールの盤面の途中の姿。 */
export function createGoalFigure(placedCount: number): NumberSnakeFigure {
  const waiting = goalPlacedNumbers.slice(placedCount);
  return {
    board: goalFigure.board,
    numbers: goalFigure.numbers.map((number) =>
      waiting.includes(number) ? null : number,
    ),
  };
}

/** 遊び方に出す盤面。問題集の問題と重ならないことを確かめるのに使う。 */
export const numberSnakeHowToPlayBoards: readonly NumberSnakeBoard[] = [
  goalFigure,
  crossedExample,
  fittingExample,
  correctionStart,
  ...[
    linkedExamples,
    filledExamples,
    reddenedExamples,
    neighboringExamples,
    operationExamples,
  ].flatMap((examples): NumberSnakeFigure[] => Object.values(examples)),
].map(({ board }) => board);
