import { createEmptySkyscrapersCity } from "@/games/skyscrapers/puzzle/board";
import {
  getSkyscrapersClueState,
  isSkyscrapersSolved,
} from "@/games/skyscrapers/puzzle/rules";
import {
  _private,
  createGoalCityView,
  GOAL_BUILDING_COUNT,
  goalSteps,
  retractionFlows,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";

const { goalBoard, goalSolution } = _private;

describe("ゴールの盤面", () => {
  test("建てる順にすべてのマスを1度ずつ通り、建て終えると決まりを全部満たすこと", () => {
    const cellIndices = goalSteps
      .map(({ cellIndex }) => cellIndex)
      .toSorted((left, right) => left - right);

    const solved = isSkyscrapersSolved(goalBoard, goalSolution);

    expect(cellIndices).toEqual(goalSolution.map((_, index) => index));
    expect(solved).toBe(true);
  });

  test("建てる途中で、外の数字が合わない行と列を作らないこと", () => {
    const states = goalSteps.map(({ viewpoint }, order) => {
      const built = new Set(
        goalSteps.slice(0, order + 1).map(({ cellIndex }) => cellIndex),
      );
      const heights = createEmptySkyscrapersCity(goalBoard.size).heights.map(
        (_, cellIndex) =>
          built.has(cellIndex) ? (goalSolution[cellIndex] ?? null) : null,
      );
      return getSkyscrapersClueState(goalBoard, heights, viewpoint);
    });

    expect(states).not.toContain(null);
    expect(states).not.toContain("unmatched");
  });

  test("数字を見て建てる間だけ、その数字を押した姿にすること", () => {
    const readings = [
      createGoalCityView(1, true),
      createGoalCityView(GOAL_BUILDING_COUNT, false),
    ].map(({ clues }) =>
      clues.filter(({ viewed }) => viewed).map(({ viewpoint }) => viewpoint),
    );

    expect(readings).toEqual([[{ side: "top", index: 1 }], []]);
  });
});

describe("retractionFlows", () => {
  const cases = [
    [
      "ほかのマスを選ぶ前の建て替え",
      "sameLot",
      [
        [2, 1],
        [2, 3],
      ],
      0,
    ],
    [
      "前のビルを建て替えて待ったで戻す",
      "restored",
      [
        [2, 1],
        [3, 1],
        [2, 1],
      ],
      1,
    ],
    [
      "待ったで続けて消す",
      "continued",
      [
        [2, 1],
        [null, null],
      ],
      1,
    ],
  ] as const;

  test.each(cases)(
    "%s では、同じ街から始めた各コマの上下の高さと、本番の建て直しの数を示すこと",
    (_, name, expectedFrames, expectedCount) => {
      const { frames, steps, retractionCount } = retractionFlows[name];

      const shown = frames.map(({ puzzleState }) => [
        puzzleState.heights[0],
        puzzleState.heights[4],
      ]);

      expect(shown).toEqual(expectedFrames);
      expect(steps).toHaveLength(frames.length - 1);
      expect(retractionCount).toBe(expectedCount);
    },
  );
});
