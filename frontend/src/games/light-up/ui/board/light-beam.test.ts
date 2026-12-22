import { listLightBeamCells } from "@/games/light-up/ui/board/light-beam";
import { createLightUpFigureCells } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";

describe("listLightBeamCells", () => {
  /**
   * ```
   * . . # .
   * . * . .
   * . . . .
   * # . . .
   * ```
   */
  const { size, cells } = createLightUpFigureCells([
    "..#.",
    ".*..",
    "....",
    "#...",
  ]);
  const nothingLit = cells.map(() => false);

  test("柱に当たるまでの縦と横の床を、電球から近い順に、光が入ってくる向きと一緒に返すこと", () => {
    const beam = listLightBeamCells(size, cells, 5, nothingLit);

    expect(beam).toEqual([
      { cellIndex: 1, direction: "up", distance: 1 },
      { cellIndex: 9, direction: "down", distance: 1 },
      { cellIndex: 4, direction: "left", distance: 1 },
      { cellIndex: 6, direction: "right", distance: 1 },
      { cellIndex: 13, direction: "down", distance: 2 },
      { cellIndex: 7, direction: "right", distance: 2 },
    ]);
  });

  describe("前から照らされていた床がある場合", () => {
    const litBefore = cells.map((_, cellIndex) => cellIndex === 9);

    test("その床は光が通り過ぎるだけで返さず、その先の床は電球からの距離で返すこと", () => {
      const beam = listLightBeamCells(size, cells, 5, litBefore);

      expect(beam.map(({ cellIndex }) => cellIndex)).not.toContain(9);
      expect(beam).toContainEqual({
        cellIndex: 13,
        direction: "down",
        distance: 2,
      });
    });
  });
});
