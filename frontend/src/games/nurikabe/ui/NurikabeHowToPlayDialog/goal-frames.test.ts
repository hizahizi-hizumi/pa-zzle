import {
  findNurikabeRuleViolations,
  hasNurikabeRuleViolation,
  isNurikabeSolved,
} from "@/games/nurikabe/puzzle/rules";
import {
  createGoalFrame,
  goalClueGrid,
  goalPaintOrder,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/goal-frames";

describe("createGoalFrame", () => {
  test("始まりは、数字のほかのマスがすべて空白であること", () => {
    const { cells } = createGoalFrame(0);

    expect(cells.filter((cell) => cell === "sea")).toEqual([]);
    expect(cells.filter((cell) => cell === "island")).toHaveLength(
      goalClueGrid.clues.filter((clue) => clue !== null).length,
    );
  });

  test("海を1マスずつ塗っていく途中のどの盤面でも、ルールの違反が出ないこと", () => {
    const violatedCounts = goalPaintOrder
      .map((_, index) => index + 1)
      .filter((count) =>
        hasNurikabeRuleViolation(
          findNurikabeRuleViolations(goalClueGrid, createGoalFrame(count)),
        ),
      );

    expect(violatedCounts).toEqual([]);
  });

  test("最後の海を塗った盤面だけが、本番の判定でクリアになること", () => {
    const total = goalPaintOrder.length;

    const solved = [total - 1, total].map((count) =>
      isNurikabeSolved(goalClueGrid, createGoalFrame(count)),
    );

    expect(solved).toEqual([false, true]);
  });
});
