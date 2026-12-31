import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { hitofudePuzzleFigureParts } from "@/games/hitofude-puzzle/ui/board/HitofudePuzzleFigure";
import { goalFigure } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

function countPathCells(): number {
  return Number(
    getGoal()
      .querySelector(`[${hitofudePuzzleFigureParts.stroke}]`)
      ?.getAttribute(hitofudePuzzleFigureParts.stroke),
  );
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countPathCells();
    fireEvent.click(screen.getByLabelText("通し終えた姿まで飛ばす"));

    const atGoal = countPathCells();

    expect([atStart, atGoal]).toEqual([1, goalFigure.solution.length]);
  });
});
