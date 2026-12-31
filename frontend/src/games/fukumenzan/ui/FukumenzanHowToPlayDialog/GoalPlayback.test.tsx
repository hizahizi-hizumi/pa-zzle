import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { goalSteps } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-definitions";
import { GoalPlayback } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの式" });
}

function countPlacedLetters(): number {
  return new Set(
    within(getGoal())
      .getAllByRole("button", { hidden: true })
      .flatMap(
        (tile) =>
          tile.getAttribute("aria-label")?.match(/^(.+) に /)?.[1] ?? [],
      ),
  ).size;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countPlacedLetters();
    fireEvent.click(screen.getByLabelText("札を入れ終えた姿まで飛ばす"));

    const atGoal = countPlacedLetters();

    expect([atStart, atGoal]).toEqual([0, goalSteps.length]);
  });
});
