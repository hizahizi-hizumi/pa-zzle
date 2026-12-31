import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { GoalPlayback } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

function isCompleted(): boolean {
  return getGoal().querySelector("[data-completed]") !== null;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = isCompleted();
    fireEvent.click(screen.getByLabelText("輪ができた姿まで飛ばす"));

    const atGoal = isCompleted();

    expect([atStart, atGoal]).toEqual([false, true]);
  });
});
