import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { goalCity } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

function countBuildings(): number {
  return within(getGoal())
    .getAllByRole("button", { hidden: true })
    .map((cell) => cell.getAttribute("aria-label") ?? "")
    .filter((label) => /列 高さ/.test(label)).length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countBuildings();
    fireEvent.click(screen.getByLabelText("街ができた姿まで飛ばす"));

    const atGoal = countBuildings();

    expect([atStart, atGoal]).toEqual([0, goalCity.lots.length]);
  });
});
