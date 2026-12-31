import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { goalFigure } from "@/games/bridges/ui/BridgesHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/bridges/ui/BridgesHowToPlayDialog/GoalPlayback";
import { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

const plankCount = goalFigure.steps.reduce((sum, { count }) => sum + count, 0);

function countPlanks(): number {
  return getGoal().querySelectorAll(
    `[${bridgesFigureParts.bridgeEdge}] [${bridgesFigureParts.bridgePlank}]`,
  ).length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countPlanks();
    fireEvent.click(screen.getByLabelText("架け終えた姿まで飛ばす"));

    const atGoal = countPlanks();

    expect([atStart, atGoal]).toEqual([0, plankCount]);
  });
});
