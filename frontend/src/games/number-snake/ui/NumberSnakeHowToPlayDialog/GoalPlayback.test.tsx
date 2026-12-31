import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { goalPlacementCount } from "@/games/number-snake/tutorial/figure-boards";
import { GoalPlayback } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

function countEmptyCells(): number {
  return within(getGoal())
    .getAllByRole("button", { hidden: true })
    .map((cell) => cell.getAttribute("aria-label") ?? "")
    .filter((label) => label.endsWith("空き")).length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countEmptyCells();
    fireEvent.click(screen.getByLabelText("つなぎ終えた姿まで飛ばす"));

    const atGoal = countEmptyCells();

    expect([atStart, atGoal]).toEqual([goalPlacementCount, 0]);
  });
});
