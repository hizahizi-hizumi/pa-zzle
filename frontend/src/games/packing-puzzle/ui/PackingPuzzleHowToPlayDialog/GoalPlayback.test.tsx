import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { goalFigure } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/GoalPlayback";

function countPiecesInTray(): number {
  return screen.queryAllByRole("button", { name: /手元$/, hidden: true })
    .length;
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("ピースがすべて手元にある盤面から、詰め終わった盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = countPiecesInTray();
    fireEvent.click(screen.getByLabelText("詰め終わった姿まで飛ばす"));

    const atGoal = countPiecesInTray();

    expect([atStart, atGoal]).toEqual([goalFigure.board.pieces.length, 0]);
  });
});
