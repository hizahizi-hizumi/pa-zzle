import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { goalBoard } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

function countEmptyCells(): number {
  return within(getGoal())
    .getAllByRole("button", { hidden: true })
    .map((cell) => cell.getAttribute("aria-label") ?? "")
    .filter((label) => label.includes("空き")).length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countEmptyCells();
    fireEvent.click(screen.getByLabelText("埋め終えた姿まで飛ばす"));

    const atGoal = countEmptyCells();

    expect([atStart, atGoal]).toEqual([
      goalBoard.givens.cells.filter((cell) => cell === null).length,
      0,
    ]);
  });
});
