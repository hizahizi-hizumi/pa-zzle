import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { goalFigure } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

function countLines(): number {
  return getGoal().querySelectorAll("[data-shown-lines] > [data-line]").length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countLines();
    fireEvent.click(screen.getByLabelText("つなぎ終えた姿まで飛ばす"));

    const atGoal = countLines();

    expect([atStart, atGoal]).toEqual([0, goalFigure.routes.length]);
  });

  test("完成した盤面で、どの線にも、完成の演出で現す太い線を重ねること", () => {
    render(<GoalPlayback />);
    fireEvent.click(screen.getByLabelText("つなぎ終えた姿まで飛ばす"));

    const solvedLines = getGoal().querySelectorAll(
      '[data-line] > [data-clear="appear"]',
    );

    expect(solvedLines).toHaveLength(goalFigure.routes.length);
  });
});
