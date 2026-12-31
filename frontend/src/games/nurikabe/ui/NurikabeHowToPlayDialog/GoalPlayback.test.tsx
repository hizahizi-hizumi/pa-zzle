import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { goalRows } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

function countWalls(): number {
  return getGoal().querySelectorAll('[aria-label$=" 壁"]').length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countWalls();
    fireEvent.click(screen.getByLabelText("塗り終えた姿まで飛ばす"));

    const atGoal = countWalls();

    const wallCount = Array.from(goalRows.join("")).filter(
      (notation) => notation === "#",
    ).length;
    expect([atStart, atGoal]).toEqual([0, wallCount]);
  });
});
