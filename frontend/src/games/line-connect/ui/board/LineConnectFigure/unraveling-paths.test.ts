import { listLineConnectUnravelingPaths } from "@/games/line-connect/ui/board/LineConnectFigure/unraveling-paths";

describe("listLineConnectUnravelingPaths", () => {
  const route = [0, 1, 2, 3, 4, 5];

  test.each([
    [
      "1マスで切れた線",
      [3],
      [
        [0, 1, 2],
        [5, 4],
      ],
    ],
    [
      "続く2マスで切れた線",
      [2, 3],
      [
        [0, 1],
        [5, 4],
      ],
    ],
    ["離れた2か所で切れた線", [1, 4], [[2, 3]]],
    ["丸のすぐ隣で切れた線", [1], [[5, 4, 3, 2]]],
  ])(
    "%sを、残った続きごとに、丸の側から切れた所へ向けて返すこと",
    (_, brokenCells, expected) => {
      const paths = listLineConnectUnravelingPaths({ route, brokenCells });

      expect(paths).toEqual(expected);
    },
  );
});
