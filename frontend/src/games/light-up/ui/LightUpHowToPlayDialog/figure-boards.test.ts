import { isLightUpSolved } from "@/games/light-up/puzzle/rules";
import { getNextLightUpPlacement } from "@/games/light-up/puzzle/transitions";
import { createLightUpCellViews } from "@/games/light-up/session/session";
import { parseCycleStep } from "@/games/light-up/ui/LightUpHowToPlayDialog/example-board";
import {
  backwardCycleFigure,
  cycleFigure,
  goalFigure,
  goalStartFigure,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";

describe("ゴールの盤面", () => {
  test("完成した盤面が、本番の判定で解けた盤面であること", () => {
    const solved = isLightUpSolved(goalFigure.board, goalFigure.placements);

    expect(solved).toBe(true);
  });

  test("始まりの盤面では、どの床も映っていないこと", () => {
    const { board, placements } = goalStartFigure;

    const lit = createLightUpCellViews(board, placements).some(
      (view) => view.lit,
    );

    expect(lit).toBe(false);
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
