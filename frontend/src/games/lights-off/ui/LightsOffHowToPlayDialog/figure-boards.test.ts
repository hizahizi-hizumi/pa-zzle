import {
  countCells,
  listCells,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import { getLightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import {
  areAllLightsOff,
  listLightsOffAffectedCells,
} from "@/games/lights-off/puzzle/rules";
import {
  goalFigure,
  goalPressedCells,
  type LightsOffFigureState,
  type LightsOffHowToPlayExample,
  misleadingCrossExample,
  overlapReadingExample,
  pressLightsOffFigure,
  pressOperationExample,
  solvedRuleExample,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";

function followHints({
  figure,
  hintCellIndices,
}: LightsOffHowToPlayExample): LightsOffFigureState {
  return hintCellIndices.reduce(pressLightsOffFigure, figure);
}

/** `solution` と同じ明かりを消せる押し方のうち、押すマスがいちばん少ないもの。 */
function listMinimumSolutions(
  { board }: LightsOffFigureState,
  solution: readonly number[],
): number[][] {
  const solutions = getLightsOffReadingBoard(board.size).unchangingPresses.map(
    (cells) => cells ^ toCellSet(solution),
  );
  const minimumPressCount = Math.min(...solutions.map(countCells));
  return solutions
    .filter((cells) => countCells(cells) === minimumPressCount)
    .map(listCells);
}

test("ゴールの図で押すマスが、いちばん少ない押し方のただ1つであること", () => {
  const solutions = listMinimumSolutions(goalFigure, goalPressedCells);

  expect(solutions).toEqual([goalPressedCells]);
});

test.each([
  ["完成のルールの例", solvedRuleExample],
  ["十字に見える例", misleadingCrossExample],
] as const)(
  "%sが、点いた盤面から始まり、手がかりのとおりに押すと全部消えること",
  (_, example) => {
    const solvedBefore = areAllLightsOff(example.figure.lights);
    const solvedAfter = areAllLightsOff(followHints(example).lights);

    expect(solvedBefore).toBe(false);
    expect(solvedAfter).toBe(true);
  },
);

test("十字に見える例で、真ん中とその上下左右が全部点いているのに、いちばん少ない押し方のどれにも真ん中が入らないこと", () => {
  const { figure, crossCenterCellIndex, hintCellIndices } =
    misleadingCrossExample;

  const crossLights = listLightsOffAffectedCells(
    figure.board,
    crossCenterCellIndex,
  ).map((cellIndex) => figure.lights[cellIndex]);
  const solutions = listMinimumSolutions(figure, hintCellIndices);

  expect(crossLights).toEqual([true, true, true, true, true]);
  expect(solutions.flat()).not.toContain(crossCenterCellIndex);
});

test("重なりの例で、消えた盤面から手がかりの2マスを押すと、押した2マスが消えたままの輪になること", () => {
  const { lights } = followHints(overlapReadingExample);

  expect(listFlaggedLightsOffCells(lights)).toEqual([1, 2, 4, 7, 9, 10]);
});

test("同じマスを2回押す例で、始めの明かりに戻ること", () => {
  const pressed = followHints(pressOperationExample);

  expect(pressed).toEqual(pressOperationExample.figure);
});
