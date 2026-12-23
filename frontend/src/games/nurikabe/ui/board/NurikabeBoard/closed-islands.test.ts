import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { listClosedIslands } from "@/games/nurikabe/ui/board/NurikabeBoard/closed-islands";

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

describe("listClosedIslands", () => {
  const cells = [
    ...[createClue(3, true), blank, sea],
    ...[sea, { ...blank, cell: "island" } as const, sea],
    ...[createClue(2, false), sea, blank],
  ];

  test("囲んだ庭だけを、数字のマスから庭の中を進む順に並べること", () => {
    const islands = listClosedIslands(3, 3, cells);

    expect(islands).toEqual([
      {
        clueCell: 0,
        cells: [
          { cellIndex: 0, step: 0 },
          { cellIndex: 1, step: 1 },
          { cellIndex: 4, step: 2 },
        ],
      },
    ]);
  });
});
