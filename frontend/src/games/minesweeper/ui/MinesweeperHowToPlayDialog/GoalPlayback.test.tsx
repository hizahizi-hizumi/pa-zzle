import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { createMinesweeperExampleBoard } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/example-board";
import { goalFigure } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/GoalPlayback";

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

const { board, puzzle } = createMinesweeperExampleBoard(goalFigure);

function countCells(state: string): number {
  return getGoal().querySelectorAll(`[data-cell-state="${state}"]`).length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、本番と同じ完成した盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = {
      revealed: countCells("revealed"),
      mine: countCells("mine"),
    };
    fireEvent.click(screen.getByLabelText("開き終えた姿まで飛ばす"));

    const atGoal = {
      revealed: countCells("revealed"),
      mine: countCells("mine"),
    };

    expect([atStart, atGoal]).toEqual([
      { revealed: puzzle.revealedCellIndices.length, mine: 0 },
      {
        revealed: board.rows * board.columns - board.mineCellIndices.length,
        mine: board.mineCellIndices.length,
      },
    ]);
  });
});
