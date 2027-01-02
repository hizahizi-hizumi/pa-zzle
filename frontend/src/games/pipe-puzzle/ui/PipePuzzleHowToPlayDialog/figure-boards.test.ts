import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";
import {
  closedShapeExample,
  edgeReadingExample,
  flowRuleExample,
  goalFigure,
  goalPressedCells,
  lockOperationExample,
  type PipePuzzleFigureState,
  pressPipePuzzleFigure,
  solvedRuleExample,
} from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/figure-boards";

function isSolved({ board, boardState }: PipePuzzleFigureState): boolean {
  return isPipePuzzleSolved(board, boardState.turns);
}

const turningFigures = [
  ["水の流れの例", flowRuleExample.figure, flowRuleExample.hintCellIndices],
  ["完成の例", solvedRuleExample.figure, solvedRuleExample.hintCellIndices],
  ["端の例", edgeReadingExample.figure, edgeReadingExample.hintCellIndices],
  [
    "閉じた形の例",
    closedShapeExample.figure,
    closedShapeExample.hintCellIndices,
  ],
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

test("固定の例で、1回目に固定し、2回目に外すこと", () => {
  const { figure, hintCellIndices, inputMode } = lockOperationExample;
  const [first, second] = hintCellIndices as [number, number];

  const locked = pressPipePuzzleFigure(figure, first, inputMode);
  const unlocked = pressPipePuzzleFigure(locked, second, inputMode);

  expect(locked.boardState.locks).toEqual([true, false, false]);
  expect(unlocked).toEqual(figure);
});
