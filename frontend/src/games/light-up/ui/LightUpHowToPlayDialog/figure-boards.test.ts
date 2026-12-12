import {
  clueFigures,
  coverageFigures,
  createGoalFigure,
  goalBulbCount,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";

describe("createGoalFigure", () => {
  test("全部の電球を置くと、床を全部照らし、照らし合わず、数字が全部ちょうどになること", () => {
    const { cells } = createGoalFigure(goalBulbCount);

    expect(
      cells.every(({ square, lit }) => square.kind !== "white" || lit),
    ).toBe(true);
    expect(cells.some(({ conflicting }) => conflicting)).toBe(false);
    expect(
      cells.every(
        ({ clueState }) => clueState === null || clueState === "exact",
      ),
    ).toBe(true);
  });

  test("電球を置く前は、どの床も照らされていないこと", () => {
    const { cells } = createGoalFigure(0);

    expect(cells.some(({ lit }) => lit)).toBe(false);
  });
});

describe("coverageFigures", () => {
  const cases = [
    ["solved", false],
    ["conflicting", true],
  ] as const;

  test.each(cases)(
    "%s の図が、照らし合う電球を本番の判定どおりに持つこと（%s）",
    (name, expected) => {
      const { cells } = coverageFigures[name];

      expect(cells.some(({ conflicting }) => conflicting)).toBe(expected);
    },
  );
});

describe("clueFigures", () => {
  const cases = [
    ["exact", "exact"],
    ["over", "over"],
  ] as const;

  test.each(cases)(
    "%s の図の数字が、本番の判定で %s になること",
    (name, expected) => {
      const { cells } = clueFigures[name];

      expect(cells.find(({ clueState }) => clueState !== null)?.clueState).toBe(
        expected,
      );
    },
  );
});
