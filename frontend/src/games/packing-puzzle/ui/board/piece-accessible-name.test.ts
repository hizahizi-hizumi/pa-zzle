import { createPackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import { getPieceAccessibleName } from "@/games/packing-puzzle/ui/board/piece-accessible-name";

describe("getPieceAccessibleName", () => {
  const shape = createPackingPuzzleShape(
    [0, 1, 2, 3].map((column) => ({ row: 0, column })),
  );
  const cases = [
    ["手元のピース", null, "ピース2 4マス 手元"],
    ["枠に置いたピース", { row: 2, column: 0 }, "ピース2 4マス 枠の3行1列から"],
  ] as const;

  test.each(cases)("%sの場所を名前に入れること", (_, position, expected) => {
    const name = getPieceAccessibleName(1, shape, position);

    expect(name).toBe(expected);
  });
});
