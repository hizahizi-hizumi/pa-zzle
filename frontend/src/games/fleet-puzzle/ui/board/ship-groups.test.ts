import {
  createInitialFleetPuzzleMarks,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { listShipGroups } from "@/games/fleet-puzzle/ui/board/ship-groups";

describe("listShipGroups", () => {
  const board = parseFleetPuzzleBoard("3x3|21|201|210|L........");
  const marks = createInitialFleetPuzzleMarks(board)
    .with(1, "ship")
    .with(5, "ship")
    .with(6, "ship")
    .with(8, "ship");

  test("隣り合う船のマスを1隻にまとめ、斜めに接する船は分けること", () => {
    const result = listShipGroups(createFleetPuzzleBoardView(board, marks));

    expect(result).toEqual([[0, 1], [5, 8], [6]]);
  });
});
