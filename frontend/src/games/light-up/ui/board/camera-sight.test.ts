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
  test("壁に当たるまでの縦と横の床を、視界が入ってくる向きとカメラからの距離と一緒に返すこと", () => {
    const sight = listSightCells(size, cells, 5);

    expect(sight.toSorted((a, b) => a.cellIndex - b.cellIndex)).toEqual([
      { cellIndex: 1, axis: "vertical", direction: "up", distance: 1 },
      { cellIndex: 4, axis: "horizontal", direction: "left", distance: 1 },
      { cellIndex: 6, axis: "horizontal", direction: "right", distance: 1 },
      { cellIndex: 7, axis: "horizontal", direction: "right", distance: 2 },
      { cellIndex: 9, axis: "vertical", direction: "down", distance: 1 },
      { cellIndex: 13, axis: "vertical", direction: "down", distance: 2 },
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

  test("同じ通路に2台あるとき、帯を1本につなぐこと", () => {
    const corridor = createLightUpFigureCells(["*.*", "###", "..."]);

    const sights = listCellSights(corridor.size, corridor.cells);

    expect(sights.slice(0, 3).map(({ horizontal }) => horizontal)).toEqual([
      { start: "camera", end: "through" },
      { start: "through", end: "through" },
      { start: "through", end: "camera" },
    ]);
  });

  test("カメラが通路の端にあるとき、帯をカメラから先へ伸ばさないこと", () => {
    const corridor = createLightUpFigureCells(["*..", "###", "..."]);

    const sights = listCellSights(corridor.size, corridor.cells);

    expect(sights[0]).toEqual({
      horizontal: { start: "camera", end: "through" },
      vertical: null,
    });
  });
});
