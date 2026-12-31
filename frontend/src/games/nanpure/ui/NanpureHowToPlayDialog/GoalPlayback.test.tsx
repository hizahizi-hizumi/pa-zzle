import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { nanpureTutorial } from "@/games/nanpure/tutorial/tutorial";
import { createNanpureExampleSession } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";
import { goalBoard } from "@/games/nanpure/ui/NanpureHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/nanpure/ui/NanpureHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

const { clues, solution } = createNanpureExampleSession(goalBoard).problem;

function countDigits(): number {
  return getGoal().querySelectorAll("[data-nanpure-digit]").length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("遊び方のゴールはチュートリアルと同じ解を使うこと", () => {
    const tutorialSolution = nanpureTutorial.goal().board;

    expect(solution).toEqual(tutorialSolution);
  });

  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countDigits();
    fireEvent.click(screen.getByLabelText("埋め終えた姿まで飛ばす"));

    const atGoal = countDigits();

    expect([atStart, atGoal]).toEqual([
      clues.filter((cell) => cell !== null).length,
      solution.length,
    ]);
  });
});
