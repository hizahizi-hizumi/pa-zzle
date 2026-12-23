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

function createFigure(
  givenRows: readonly string[],
  numberRows: readonly string[] = givenRows,
): NumberSnakeFigure {
  return {
    board: parseNumberSnakeBoard(givenRows),
    numbers: parseNumberSnakeNumbers(numberRows),
  };
}

const linkGivenRows = ["1 . 3", ". . .", "9 . ."];

export const linkFigures = {
  connected: createFigure(linkGivenRows, ["1 . 3", ". 2 .", "9 . ."]),
  separated: createFigure(linkGivenRows, ["1 . 3", ". . .", "9 . 2"]),
};

const fillGivenRows = ["1 . 4", ". . .", "9 . 6"];

export const fillFigures = {
  start: createFigure(fillGivenRows),
  filled: createFigure(fillGivenRows, ["1 3 4", "8 2 5", "9 7 6"]),
};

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
