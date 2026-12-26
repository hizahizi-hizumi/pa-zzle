import type { FleetPuzzleMarks } from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleCompletion } from "@/games/fleet-puzzle/ui/board/fleet-puzzle-completion";

const size = 3;
const blankMarks: FleetPuzzleMarks = Array(size * size).fill(null);
const marks = blankMarks.with(2, "ship");

describe("createFleetPuzzleCompletion", () => {
  test("塗っていないマスを、空白だったマスとして返すこと", () => {
    const { blankCellIndices } = createFleetPuzzleCompletion({
      size,
      marks,
      operation: null,
    });

    expect(blankCellIndices).toEqual([0, 1, 3, 4, 5, 6, 7, 8]);
  });

  test("最後の操作で変わったマスから海に変えること", () => {
    const { originCellIndex } = createFleetPuzzleCompletion({
      size,
      marks,
      operation: { id: 0, type: "ship-placed", cellIndices: [2] },
    });

    expect(originCellIndex).toBe(2);
  });

  test("最後に手を入れたマスが分からないときは、中央から海に変えること", () => {
    const { originCellIndex } = createFleetPuzzleCompletion({
      size,
      marks,
      operation: null,
    });

    expect(originCellIndex).toBe(4);
  });
});
