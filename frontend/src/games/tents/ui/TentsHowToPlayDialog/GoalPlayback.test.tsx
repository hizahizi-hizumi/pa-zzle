import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { goalFigure } from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/tents/ui/TentsHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

function countTents(): number {
  return within(getGoal())
    .getAllByRole("button", { hidden: true })
    .map((cell) => cell.getAttribute("aria-label") ?? "")
    .filter((label) => label.includes("テント")).length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countTents();
    fireEvent.click(screen.getByLabelText("全部張った姿まで飛ばす"));

    const atGoal = countTents();

    const tentCount = goalFigure.placements.filter(
      (placement) => placement === "tent",
    ).length;
    expect([atStart, atGoal]).toEqual([0, tentCount]);
  });
});
