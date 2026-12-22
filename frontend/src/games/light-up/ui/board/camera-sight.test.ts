import {
  listCellSights,
  listSightCells,
} from "@/games/light-up/ui/board/camera-sight";
import { createLightUpFigureCells } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";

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

describe("listSightCells", () => {
  test("壁に当たるまでの縦と横の床を、カメラから近い順に、視界が入ってくる向きと一緒に返すこと", () => {
    const sight = listSightCells(size, cells, 5);

    expect(sight).toEqual([
      { cellIndex: 1, axis: "vertical", direction: "up", distance: 1 },
      { cellIndex: 9, axis: "vertical", direction: "down", distance: 1 },
      { cellIndex: 4, axis: "horizontal", direction: "left", distance: 1 },
      { cellIndex: 6, axis: "horizontal", direction: "right", distance: 1 },
      { cellIndex: 13, axis: "vertical", direction: "down", distance: 2 },
      { cellIndex: 7, axis: "horizontal", direction: "right", distance: 2 },
    ]);
  });
});

describe("listCellSights", () => {
  test("カメラの視界が通るマスにだけ、通る向きの帯を置くこと", () => {
    const sights = listCellSights(size, cells);

    const horizontal = sights.flatMap(({ horizontal }, index) =>
      horizontal ? [index] : [],
    );
    const vertical = sights.flatMap(({ vertical }, index) =>
      vertical ? [index] : [],
    );

    expect(horizontal).toEqual([4, 5, 6, 7]);
    expect(vertical).toEqual([1, 5, 9, 13]);
  });

  test("帯の両端のマスだけを、壁や盤面の端の手前で止めること", () => {
    const sights = listCellSights(size, cells);

    const row = [4, 5, 6, 7].map((index) => sights[index]?.horizontal);

    expect(row).toEqual([
      { start: "stop", end: "reach" },
      { start: "reach", end: "reach" },
      { start: "reach", end: "reach" },
      { start: "reach", end: "stop" },
    ]);
  });

  test("カメラが通路の端にあるとき、帯をカメラから先へ伸ばさないこと", () => {
    const corridor = createLightUpFigureCells(["*..", "###", "..."]);

    const sights = listCellSights(corridor.size, corridor.cells);

    expect(sights[0]).toEqual({
      horizontal: { start: "camera", end: "reach" },
      vertical: null,
    });
  });
});
