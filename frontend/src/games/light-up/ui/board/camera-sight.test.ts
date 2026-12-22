import {
  listCameraSightCells,
  listSightBands,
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

describe("listCameraSightCells", () => {
  test("壁に当たるまでの縦と横の床を、視界が入ってくる向きとカメラからの距離と一緒に返すこと", () => {
    const sight = listCameraSightCells(size, cells, 5);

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

describe("listSightBands", () => {
  test("カメラの視界が通るマスにだけ、通る向きの帯を置くこと", () => {
    const sights = listSightBands(size, cells);

    const horizontal = sights.flatMap(({ horizontal }, index) =>
      horizontal ? [index] : [],
    );
    const vertical = sights.flatMap(({ vertical }, index) =>
      vertical ? [index] : [],
    );

    expect(horizontal).toEqual([4, 5, 6, 7]);
    expect(vertical).toEqual([1, 5, 9, 13]);
  });

  describe("同じ通路に2台ある場合", () => {
    const corridor = createLightUpFigureCells(["*.*", "###", "..."]);

    test("帯を1本につなぐこと", () => {
      const sights = listSightBands(corridor.size, corridor.cells);

      expect(sights.slice(0, 3).map(({ horizontal }) => horizontal)).toEqual([
        { start: "camera", end: "through" },
        { start: "through", end: "through" },
        { start: "through", end: "camera" },
      ]);
    });
  });

  describe("カメラが通路の端にある場合", () => {
    const corridor = createLightUpFigureCells(["*..", "###", "..."]);

    test("帯をカメラから先へ伸ばさないこと", () => {
      const sights = listSightBands(corridor.size, corridor.cells);

      expect(sights[0]).toEqual({
        horizontal: { start: "camera", end: "through" },
        vertical: null,
      });
    });
  });
});
