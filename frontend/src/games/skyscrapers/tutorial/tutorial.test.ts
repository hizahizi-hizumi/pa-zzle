import { isSkyscrapersSolved } from "@/games/skyscrapers/puzzle/rules";
import {
  _private,
  findSkyscrapersTutorialHint,
  getSkyscrapersTutorialProgressRatio,
  listSkyscrapersTutorialCueCells,
  type SkyscrapersTutorialAction,
  type SkyscrapersTutorialBoardState,
  type SkyscrapersTutorialRuleId,
  skyscrapersTutorial,
} from "@/games/skyscrapers/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

const { board, solution } = _private;

type Progress = TutorialProgress<
  SkyscrapersTutorialRuleId,
  SkyscrapersTutorialBoardState
>;

function perform(
  progress: Progress,
  actions: readonly SkyscrapersTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(skyscrapersTutorial, current, action),
    progress,
  );
}

function build(
  cellIndex: number,
  height: number,
): readonly SkyscrapersTutorialAction[] {
  return [
    { type: "select", cellIndex },
    { type: "height", height },
  ];
}

function buildSolution(
  cellIndices: readonly number[],
): readonly SkyscrapersTutorialAction[] {
  return cellIndices.flatMap((cellIndex) =>
    build(cellIndex, solution[cellIndex] ?? 0),
  );
}

const firstStep = finishTutorialIntro(startTutorial(skyscrapersTutorial));
const guidedCells = [0, 3, 4, 5, 6] as const;
const freePlay = perform(firstStep, buildSolution(guidedCells));

describe("skyscrapersTutorial", () => {
  test("ゴールの街が決まりを全部満たすこと", () => {
    const solved = isSkyscrapersSolved(
      board,
      skyscrapersTutorial.goal().city.heights,
    );

    expect(solved).toBe(true);
  });

  const stepCases = [
    ["始め", [], 0],
    ["1つ目の手順の後", [0], 1],
    ["2つ目の手順の途中", [0, 3, 4], 1],
    ["2つ目の手順の後", [0, 3, 4, 5], 2],
    ["手順を全部終えた後", guidedCells, 3],
  ] as const;

  test.each(stepCases)(
    "%s に、進んだ手順の番号になること",
    (_, cellIndices, expected) => {
      const progress = perform(firstStep, buildSolution(cellIndices));

      expect(progress.stepIndex).toBe(expected);
    },
  );

  test("手順の間は、印の外のマスを選ばせないこと", () => {
    const progress = perform(firstStep, [{ type: "select", cellIndex: 8 }]);

    expect(progress).toBe(firstStep);
  });

  test("違う高さを建てても手順を進めず、同じマスを建て直せること", () => {
    const wrong = perform(firstStep, build(0, 2));

    const fixed = perform(wrong, [{ type: "height", height: 3 }]);

    expect(wrong.stepIndex).toBe(0);
    expect(fixed.stepIndex).toBe(1);
  });

  const violationCases = [
    [
      "同じ高さを並べた",
      [...buildSolution(guidedCells), ...build(7, 2)],
      "同じ高さのビルが行か列に並んでいます",
    ],
    [
      "全部建てた行の見える数を違えた",
      [...buildSolution([0, 3]), ...build(4, 3), ...build(5, 2)],
      "赤い数字と見えるビルの数が違います",
    ],
  ] as const;

  test.each(violationCases)(
    "%s ときに、そのわけを言うこと",
    (_, actions, expected) => {
      const violated = perform(firstStep, actions);

      const { headline } = getTutorialMessage(skyscrapersTutorial, violated, {
        entry: "home",
        violationSettled: true,
      });

      expect(headline).toBe(expected);
    },
  );

  test("残りの空き地に全部建てると解き終えること", () => {
    const progress = perform(freePlay, buildSolution([1, 2, 7, 8]));

    expect(progress.phase).toBe("solved");
    expect(getSkyscrapersTutorialProgressRatio(progress.boardState)).toBe(1);
  });
});

describe("listSkyscrapersTutorialCueCells", () => {
  test("手順のマスのうち、まだ正しく建っていないものだけを示すこと", () => {
    const progress = perform(firstStep, buildSolution([0, 3]));

    const cells = listSkyscrapersTutorialCueCells(
      getTutorialSituation(skyscrapersTutorial, progress),
      progress.boardState,
    );

    expect(cells).toEqual([4, 5]);
  });
});

describe("findSkyscrapersTutorialHint", () => {
  test("建てられる高さが1つだけの空き地を示すこと", () => {
    const hint = findSkyscrapersTutorialHint(freePlay.boardState);

    expect(hint?.cellIndex).toBe(1);
  });

  test("違う高さのビルがあれば、先にそれを示すこと", () => {
    const wrong = perform(freePlay, build(8, 3));

    const hint = findSkyscrapersTutorialHint(wrong.boardState);

    expect(hint?.cellIndex).toBe(8);
    expect(hint?.message.headline).toBe("印のビルの高さが違います");
  });

  test("空き地が残る間は、いつでも次に建てる所を示すこと", () => {
    const orders = [[], [1], [1, 2], [1, 2, 7]];

    const hints = orders.map((cellIndices) =>
      findSkyscrapersTutorialHint(
        perform(freePlay, buildSolution(cellIndices)).boardState,
      ),
    );

    expect(hints.every((hint) => hint !== null)).toBe(true);
  });
});
