import {
  isPipePuzzleSolved,
  listPipePuzzleWaterSteps,
} from "@/games/pipe-puzzle/puzzle/rules";
import {
  edgeReadingExample,
  facingEndsExample,
  flowRuleExample,
  goalFigure,
  goalPressedCells,
  lockOperationExample,
  loopExample,
  type PipePuzzleFigureState,
  pressPipePuzzleFigure,
  solvedRuleExample,
  turnOperationExample,
} from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/figure-boards";

function isSolved({ board, boardState }: PipePuzzleFigureState): boolean {
  return isPipePuzzleSolved(board, boardState.turns);
}

const turningFigures = [
  ["水の流れの例", flowRuleExample.figure, flowRuleExample.hintCellIndices],
  ["完成の例", solvedRuleExample.figure, solvedRuleExample.hintCellIndices],
  ["端の例", edgeReadingExample.figure, edgeReadingExample.hintCellIndices],
  [
    "行き止まりの例",
    facingEndsExample.figure,
    facingEndsExample.hintCellIndices,
  ],
  ["輪の例", loopExample.figure, loopExample.hintCellIndices],
  ["ゴールの図", goalFigure, goalPressedCells],
] as const;

test.each(turningFigures)(
  "%sが、水の届かないパイプのある盤面から始まり、示すとおりに回すと全部に水が届くこと",
  (_, figure, cellIndices) => {
    const solvedBefore = isSolved(figure);
    const solvedAfter = isSolved(
      cellIndices.reduce<PipePuzzleFigureState>(
        (current, cellIndex) => pressPipePuzzleFigure(current, cellIndex),
        figure,
      ),
    );

    expect(solvedBefore).toBe(false);
    expect(solvedAfter).toBe(true);
  },
);

const dryCellCases = [
  [
    "端の例では、外を向いた左上に水が届き、その下にだけ",
    edgeReadingExample,
    [3],
  ],
  ["行き止まりの例では、向き合った2本にだけ", facingEndsExample, [0, 1]],
  ["輪の例では、輪の外の4本にだけ", loopExample, [0, 3, 4, 7]],
] as const;

test.each(dryCellCases)("%s、水が届いていないこと", (_, example, expected) => {
  const { board, boardState } = example.figure;

  const dryCells = listPipePuzzleWaterSteps(board, boardState.turns).flatMap(
    (step, cellIndex) => (step === null ? [cellIndex] : []),
  );

  expect(dryCells).toEqual(expected);
});

test("回し方の例で、示すとおりに押すと、1周して始めの向きに戻ること", () => {
  const { figure, hintCellIndices } = turnOperationExample;

  const turned = hintCellIndices.reduce<PipePuzzleFigureState>(
    (current, cellIndex) => pressPipePuzzleFigure(current, cellIndex),
    figure,
  );

  expect(turned).toEqual(figure);
});

test("固定の例で、1回目に固定し、2回目に外すこと", () => {
  const { figure, hintCellIndices, hintInputMode } = lockOperationExample;
  const [first, second] = hintCellIndices as [number, number];

  const locked = pressPipePuzzleFigure(figure, first, hintInputMode);
  const unlocked = pressPipePuzzleFigure(locked, second, hintInputMode);

  expect(locked.boardState.locks).toEqual([true, false, false]);
  expect(unlocked).toEqual(figure);
});
