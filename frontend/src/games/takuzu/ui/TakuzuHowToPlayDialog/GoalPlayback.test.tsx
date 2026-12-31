import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { createTakuzuExampleBoard } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/example-board";
import { goalFigure } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

const { givens, board } = createTakuzuExampleBoard(goalFigure);
const givenCount = givens.cells.filter((cell) => cell !== null).length;

function countDigits(): number {
  return getGoal().querySelectorAll("[data-takuzu-digit]").length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback goal={goalFigure} />);
    const atStart = countDigits();
    fireEvent.click(screen.getByLabelText("埋め終えた姿まで飛ばす"));

    const atGoal = countDigits();

    expect([atStart, atGoal]).toEqual([givenCount, board.cells.length]);
  });
});
