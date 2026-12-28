import { listLightsOffMinimumSolutions } from "@/games/lights-off/problem/generation/minimum-solutions";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import {
  areAllLightsOff,
  listLightsOffAffectedCells,
} from "@/games/lights-off/puzzle/rules";
import {
  cornerReadingExample,
  countLightsOffChanges,
  countLightsOffReturnedLights,
  getLightsOffFigureLights,
  goalFigure,
  goalPressedCells,
  headerCountExample,
  holeRuleExamples,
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

function isDark(figure: LightsOffFigureState): boolean {
  return areAllLightsOff(getLightsOffFigureLights(figure));
}

function listMinimumSolutions({
  board,
  initialLights,
}: LightsOffFigureState): number[][] {
  return listLightsOffMinimumSolutions(board, initialLights).map(
    listFlaggedLightsOffCells,
  );
}

test("ゴールの図で押すマスが、いちばん少ない押し方のただ1つであること", () => {
  const solutions = listMinimumSolutions(goalFigure);

  expect(solutions).toEqual([goalPressedCells]);
});

test("完成のルールの例が、点いた盤面から始まり、手がかりのマスを押すと全部消えること", () => {
  const darkBefore = isDark(solvedRuleExample.figure);
  const darkAfter = isDark(followHints(solvedRuleExample));

  expect(darkBefore).toBe(false);
  expect(darkAfter).toBe(true);
});

test("十字に見える例で、真ん中とその上下左右が全部点いているのに、いちばん少ない押し方のどれにも真ん中が入らないこと", () => {
  const { figure, crossCenterCellIndex } = misleadingCrossExample;
  const lights = getLightsOffFigureLights(figure);

  const crossLights = listLightsOffAffectedCells(
    figure.board,
    crossCenterCellIndex,
  ).map((cellIndex) => lights[cellIndex]);
  const solutions = listMinimumSolutions(figure);

  expect(crossLights).toEqual([true, true, true, true, true]);
  expect(solutions.flat()).not.toContain(crossCenterCellIndex);
});

test("十字に見える例で、手がかりのとおりに押すと、いちばん少ない押し方で全部消えること", () => {
  const [solution = []] = listMinimumSolutions(misleadingCrossExample.figure);

  expect(isDark(followHints(misleadingCrossExample))).toBe(true);
  expect(solution).toHaveLength(misleadingCrossExample.hintCellIndices.length);
});

test("角の例で、角が変わるのが、角と隣の2マスを押したときだけであること", () => {
  const { figure, cornerCellIndex } = cornerReadingExample;

  const changingCells = figure.presses.flatMap((_, cellIndex) =>
    countLightsOffChanges(figure.board, [cellIndex], cornerCellIndex) > 0
      ? [cellIndex]
      : [],
  );

  expect(changingCells).toEqual([0, 1, 4]);
});

test("マスの無い所を押しても図が変わらないこと", () => {
  const { figure } = holeRuleExamples[1];
  const [holeCellIndex = -1] = figure.board.holeCellIndices;
  const pressed = pressLightsOffFigure(figure, holeCellIndex);

  expect(pressed).toBe(figure);
});

test("重なりの例で、消えた盤面から手がかりの2マスを押すと、押した2マスだけが消えたままになること", () => {
  const lights = getLightsOffFigureLights(followHints(overlapReadingExample));

  expect(listFlaggedLightsOffCells(lights)).toEqual([1, 2, 4, 7, 9, 10]);
});

test("同じマスを2回押す例で、始めの明かりと印に戻ること", () => {
  const { figure } = pressOperationExample;
  const pressed = followHints(pressOperationExample);

  expect(pressed).toEqual(figure);
});

describe("最少の数を添える例", () => {
  const cases = [["画面の上の数の例", headerCountExample]] as const;

  test.each(cases)(
    "%sの最少の数が解法器の答えと合い、手がかりのとおりに押すと全部消えること",
    (_, example) => {
      const [solution = []] = listMinimumSolutions(example.figure);

      expect(solution).toHaveLength(example.minimumPressCount);
      expect(isDark(followHints(example))).toBe(true);
    },
  );
});

describe("countLightsOffReturnedLights", () => {
  const cases = [
    ["1マスだけ押すと0", [5], 0],
    ["隣り合う2マスを押すと2", [5, 6], 2],
    ["斜めの2マスを押すと2", [5, 10], 2],
    ["間を1マス空けた2マスを押すと1", [4, 6], 1],
    ["同じマスを2回押すと、そのマスと上下左右の5", [5, 5], 5],
    ["離れた2マスを押すと0", [0, 15], 0],
    ["どのマスも奇数回だけ変わるなら0", [5, 6, 9, 10], 0],
    ["3回変わる明かりを含むなら、偶数回変わる明かりだけの数", [4, 5, 6], 2],
  ] as const;

  test.each(cases)("%sを返すこと", (_, pressedCells, expected) => {
    const count = countLightsOffReturnedLights(
      { size: 4, holeCellIndices: [] },
      pressedCells,
    );

    expect(count).toBe(expected);
  });
});
