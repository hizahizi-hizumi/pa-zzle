import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { goalLineCount } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

/** 線は両端の点の読み上げに1回ずつ出る。 */
function countLines(): number {
  const text = Array.from(
    getGoal().querySelectorAll("[data-dot]"),
    (dot) => dot.textContent,
  ).join();
  return (text.match(/に線/g)?.length ?? 0) / 2;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countLines();
    fireEvent.click(screen.getByLabelText("輪ができた姿まで飛ばす"));

    const atGoal = countLines();

    expect([atStart, atGoal]).toEqual([0, goalLineCount]);
  });
});
