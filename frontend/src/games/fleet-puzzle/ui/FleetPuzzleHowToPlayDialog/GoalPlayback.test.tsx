import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { GoalPlayback } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/GoalPlayback";
import { goalHiddenShipCells } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/goal-playback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

function countPlacedCells(): number {
  return within(getGoal())
    .getAllByRole("button", { hidden: true })
    .map((cell) => cell.getAttribute("aria-label") ?? "")
    .filter((label) => label.includes("船") && !label.includes("最初から"))
    .length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countPlacedCells();
    fireEvent.click(screen.getByLabelText("全部見つけた姿まで飛ばす"));

    const atGoal = countPlacedCells();

    expect([atStart, atGoal]).toEqual([0, goalHiddenShipCells.length]);
  });
});
