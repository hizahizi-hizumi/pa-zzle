import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { goalFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/light-up/ui/LightUpHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

function countCameras(): number {
  return within(getGoal())
    .getAllByRole("button", { hidden: true })
    .map((cell) => cell.getAttribute("aria-label") ?? "")
    .filter((label) => label.includes("カメラ")).length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countCameras();
    fireEvent.click(screen.getByLabelText("映し終えた姿まで飛ばす"));

    const atGoal = countCameras();

    const cameraCount = goalFigure.placements.filter(
      (placement) => placement === "bulb",
    ).length;
    expect([atStart, atGoal]).toEqual([0, cameraCount]);
  });
});
