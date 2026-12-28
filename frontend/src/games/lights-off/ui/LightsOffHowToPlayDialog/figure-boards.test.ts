import { listLightsOffMinimumSolutions } from "@/games/lights-off/problem/generation/minimum-solutions";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import { areAllLightsOff } from "@/games/lights-off/puzzle/rules";
import {
  countLightsOffFigureReturnedLights,
  countReadingExample,
  createLightsOffFigure,
  getLightsOffFigureLights,
  goalFigure,
  goalPressedCells,
  headerCountExample,
  holeRuleExamples,
  type LightsOffFigureState,
  type LightsOffHowToPlayExample,
  overlapReadingExample,
  pressLightsOffFigure,
  pressOperationExample,
  solvedRuleExamples,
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

test("完成のルールの例が、消えた盤面から始めて明かりが点くものと、点いた盤面から始めて全部消えるものの対であること", () => {
  const darkness = solvedRuleExamples.map((example) => [
    isDark(example.figure),
    isDark(followHints(example)),
  ]);

  expect(darkness).toEqual([
    [true, false],
    [false, true],
  ]);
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
  const cases = [
    ["まとまりの数と比べる例", countReadingExample],
    ["画面の上の数の例", headerCountExample],
  ] as const;

  test.each(cases)(
    "%sの最少の数が解法器の答えと合い、手がかりのとおりに押すと全部消えること",
    (_, example) => {
      const [solution = []] = listMinimumSolutions(example.figure);

      expect(solution).toHaveLength(example.minimumPressCount);
      expect(isDark(followHints(example))).toBe(true);
    },
  );
});

describe("countLightsOffFigureReturnedLights", () => {
  const cases = [
    ["1マスだけ押した図では0", [5], 0],
    ["隣り合う2マスを押した図では2", [5, 6], 2],
    ["斜めの2マスを押した図では2", [5, 10], 2],
    ["離れた2マスを押した図では0", [0, 15], 0],
    [
      "3回変わった明かりを含む図では、偶数回変わった明かりだけの数",
      [4, 5, 6],
      2,
    ],
  ] as const;

  test.each(cases)("%sを返すこと", (_, pressedCells, expected) => {
    const figure = createLightsOffFigure(
      ["----", "----", "----", "----"],
      pressedCells,
    );

    const count = countLightsOffFigureReturnedLights(figure);

    expect(count).toBe(expected);
  });
});
