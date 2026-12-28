import { listLightsOffMinimumSolutions } from "@/games/lights-off/problem/generation/minimum-solutions";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import {
  getLightsOffFigureLights,
  goalFigure,
  goalPressedCells,
  holeRuleExample,
  pressLightsOffFigure,
  solvedRuleExample,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";

test("ゴールの図で押すマスが、いちばん少ない押し方のただ1つであること", () => {
  const solutions = listLightsOffMinimumSolutions(
    goalFigure.board,
    goalFigure.initialLights,
  ).map(listFlaggedLightsOffCells);

  expect(solutions).toEqual([goalPressedCells]);
});

test("完成のルールの例で、指したマスを押すと全部消えること", () => {
  const pressed = pressLightsOffFigure(
    solvedRuleExample.figure,
    solvedRuleExample.hintCellIndex,
  );
  const lights = getLightsOffFigureLights(pressed);

  expect(lights).not.toContain(true);
});

test("穴のルールの例で、穴を押しても図が変わらないこと", () => {
  const { figure } = holeRuleExample;
  const [holeCellIndex = -1] = figure.board.holeCellIndices;
  const pressed = pressLightsOffFigure(figure, holeCellIndex);

  expect(pressed).toBe(figure);
});
