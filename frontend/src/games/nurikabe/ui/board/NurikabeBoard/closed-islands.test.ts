import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { listClosedIslands } from "@/games/nurikabe/ui/board/NurikabeBoard/closed-islands";

const blank: NurikabeCellView = {
  cell: "blank",
  clue: null,
  violating: false,
  settled: false,
};
const sea: NurikabeCellView = { ...blank, cell: "sea" };

function createClue(clue: number, settled: boolean): NurikabeCellView {
  return { ...blank, cell: "island", clue, settled };
}

describe("listClosedIslands", () => {
  const cells = [
    ...[createClue(3, true), blank, sea],
    ...[sea, { ...blank, cell: "island" } as const, sea],
    ...[createClue(2, false), sea, blank],
  ];

  test("閉じた島だけを、数字のマスから島の中を進む順に並べること", () => {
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

  test("閉じた島の中を海にして、知らせが追いつくまでの間は、数の足りない島を含めないこと", () => {
    const islands = listClosedIslands(3, 3, cells.with(4, sea));

    expect(islands).toEqual([]);
  });
});
