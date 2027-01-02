import { isLightUpSolved } from "@/games/light-up/puzzle/rules";
import { getNextLightUpPlacement } from "@/games/light-up/puzzle/transitions";
import { createLightUpCellViews } from "@/games/light-up/session/session";
import {
  alternationFigure,
  createGoalFigure,
  goalBulbCells,
  goalRows,
  parseLightUpFigure,
  secondaryAlternationFigure,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";

describe("createGoalFigure", () => {
  test("答えのカメラを全部置くと、本番の判定で解けた盤面になること", () => {
    const { board, placements } = createGoalFigure(goalBulbCells.length);

    expect(isLightUpSolved(board, placements)).toBe(true);
  });

  test("答えのカメラを全部置いた姿が、ゴールの盤面の記法と同じになること", () => {
    const goal = createGoalFigure(goalBulbCells.length);

    expect(goal).toEqual(parseLightUpFigure(goalRows));
  });

  test("カメラを置く前は、どの床も映っていないこと", () => {
    const { board, placements } = createGoalFigure(0);

    const lit = createLightUpCellViews(board, placements).some(
      (view) => view.lit,
    );

    expect(lit).toBe(false);
  });

  test("最後のカメラの1つ前までは、解けていないこと", () => {
    const { board, placements } = createGoalFigure(goalBulbCells.length - 1);

    expect(isLightUpSolved(board, placements)).toBe(false);
  });
});

describe("押して変わる姿の図", () => {
  const cases = [
    ["押した", alternationFigure],
    ["右クリックした", secondaryAlternationFigure],
  ] as const;

  test.each(cases)(
    "%s ときの図の姿が、本番の変わり方で次々に移り、最初の姿へ戻ること",
    (_, { button, placements }) => {
      const moved = placements.map((placement) =>
        getNextLightUpPlacement(placement, button),
      );

      expect(moved).toEqual([...placements.slice(1), placements[0]]);
    },
  );
});
