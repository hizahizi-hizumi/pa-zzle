import { isLightUpSolved } from "@/games/light-up/puzzle/rules";
import { getNextLightUpPlacement } from "@/games/light-up/puzzle/transitions";
import { createLightUpCellViews } from "@/games/light-up/session/session";
import { parseCycleStep } from "@/games/light-up/ui/LightUpHowToPlayDialog/example-board";
import {
  backwardCycleFigure,
  createGoalFigure,
  cycleFigure,
  goalBulbCells,
  goalRows,
  parseLightUpFigure,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";

describe("createGoalFigure", () => {
  test("答えの電球を全部置くと、本番の判定で解けた盤面になること", () => {
    const { board, placements } = createGoalFigure(goalBulbCells.length);

    expect(isLightUpSolved(board, placements)).toBe(true);
  });

  test("答えの電球を全部置いた姿が、ゴールの盤面の記法と同じになること", () => {
    const goal = createGoalFigure(goalBulbCells.length);

    expect(goal).toEqual(parseLightUpFigure(goalRows));
  });

  test("電球を置く前は、どの床も照らされていないこと", () => {
    const { board, placements } = createGoalFigure(0);

    const lit = createLightUpCellViews(board, placements).some(
      (view) => view.lit,
    );

    expect(lit).toBe(false);
  });

  test("最後の電球の1つ前までは、解けていないこと", () => {
    const { board, placements } = createGoalFigure(goalBulbCells.length - 1);

    expect(isLightUpSolved(board, placements)).toBe(false);
  });
});

describe("巡る順の図", () => {
  const cases = [
    ["押すたび", cycleFigure],
    ["右クリック", backwardCycleFigure],
  ] as const;

  test.each(cases)(
    "%s の図の姿が、本番の巡る順で次々に移り、最初の姿へ戻ること",
    (_, { direction, steps }) => {
      const placements = steps.map(({ rows }) => parseCycleStep(rows));

      const moved = placements
        .slice(0, -1)
        .map((placement) => getNextLightUpPlacement(placement, direction));

      expect(moved).toEqual(placements.slice(1));
      expect(placements.at(-1)).toBe(placements[0]);
    },
  );
});
