import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { findClosedIslandCells } from "@/games/nurikabe/ui/board/NurikabeBoard/closed-islands";

const blank: NurikabeCellView = {
  cell: "blank",
  clue: null,
  violating: false,
  closesIsland: false,
};
const sea: NurikabeCellView = { ...blank, cell: "sea" };

function createClue(clue: number, closesIsland: boolean): NurikabeCellView {
  return { ...blank, cell: "island", clue, closesIsland };
}

describe("findClosedIslandCells", () => {
  const cells = [
    ...[createClue(3, true), blank, sea],
    ...[sea, { ...blank, cell: "island" } as const, sea],
    ...[createClue(2, false), sea, blank],
  ];

  test("囲んだ庭だけの、数字と庭のマスを返すこと", () => {
    const closedCells = findClosedIslandCells(3, 3, cells);

    expect(closedCells).toEqual(new Set([0, 1, 4]));
  });
});
