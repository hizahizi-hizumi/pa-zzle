import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { goalRectangles } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

function countRectangles(): number {
  return getGoal().querySelectorAll('[data-piece="fitting"]').length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countRectangles();
    fireEvent.click(screen.getByLabelText("切り分け終えた姿まで飛ばす"));

    const atGoal = countRectangles();

    expect([atStart, atGoal]).toEqual([0, goalRectangles.length]);
  });
});
