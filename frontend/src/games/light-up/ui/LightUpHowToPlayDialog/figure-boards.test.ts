import { difficultyLevels } from "@/games/difficulty";
import {
  listLightUpPoolEntries,
  toLightUpPooledProblem,
} from "@/games/light-up/problem/problem-pool";
import {
  clueFigures,
  coverageFigures,
  createGoalFigure,
  goalBulbCount,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";

describe("createGoalFigure", () => {
  const goal = createGoalFigure(goalBulbCount);
  const poolSizes = difficultyLevels.flatMap(({ id }) =>
    listLightUpPoolEntries(id).map(
      (entry) => toLightUpPooledProblem(entry).problem.board.size,
    ),
  );

  test("全部の電球を置くと、床を全部照らし、照らし合わず、数字が全部ちょうどになること", () => {
    const cells = goal.cells;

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

  test("問題集のどの盤面とも大きさが違い、出題の答えを見せないこと", () => {
    const size = goal.size;

    expect(poolSizes).not.toContain(size);
  });

  test("電球を置く前は、どの床も照らされていないこと", () => {
    const start = createGoalFigure(0);

    expect(start.cells.some(({ lit }) => lit)).toBe(false);
  });
});

describe("ルールの図", () => {
  const cases = [
    ["全部照らした図", coverageFigures.solved, false, null],
    ["照らし合う図", coverageFigures.conflicting, true, null],
    ["数字がちょうどの図", clueFigures.exact, false, "exact"],
    ["数字が多すぎる図", clueFigures.over, false, "over"],
  ] as const;

  test.each(cases)(
    "%s が、本番の判定で見せたい姿になること",
    (_, figure, conflicting, clueState) => {
      const cells = figure.cells;

      expect(cells.some((cell) => cell.conflicting)).toBe(conflicting);
      expect(
        cells.find(({ square }) => square.kind === "black")?.clueState ?? null,
      ).toBe(clueState);
    },
  );
});
