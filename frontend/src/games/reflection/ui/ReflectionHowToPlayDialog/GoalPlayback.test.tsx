import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { reflectionPieceLabels } from "@/games/reflection/ui/piece-label";
import { goalFigure } from "@/games/reflection/ui/ReflectionHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/reflection/ui/ReflectionHowToPlayDialog/GoalPlayback";

const goalPieceCount = goalFigure.solution.cells.filter(
  (cell) => cell !== null,
).length;

function countPlacedPieces(): number {
  const labels = Object.values(reflectionPieceLabels);
  return within(screen.getByRole("img", { name: "ゴールの盤面" }))
    .getAllByRole("button", { hidden: true })
    .filter((button) =>
      labels.some((label) =>
        button.getAttribute("aria-label")?.endsWith(` ${label}`),
      ),
    ).length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("ピースの無い盤面から、置き終えた盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countPlacedPieces();
    fireEvent.click(screen.getByLabelText("置き終えた姿まで飛ばす"));

    const atGoal = countPlacedPieces();

    expect([atStart, atGoal]).toEqual([0, goalPieceCount]);
  });
});
