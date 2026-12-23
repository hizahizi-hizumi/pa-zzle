import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";
import { createTentsBoardView } from "@/games/tents/session/session";
import { listTentsClearSteps } from "@/games/tents/ui/board/clear/clear-steps";

describe("listTentsClearSteps", () => {
  const { board, solution } = parseTentsSolvedLayout(["TA.", "...", "AT."]);

  test("組になる木を添えて、テントを上の行から順に並べること", () => {
    const steps = listTentsClearSteps(createTentsBoardView(board, solution));

    expect(steps).toEqual([
      { treeIndex: 0, tentIndex: 1, step: 0 },
      { treeIndex: 7, tentIndex: 6, step: 1 },
    ]);
  });
});
