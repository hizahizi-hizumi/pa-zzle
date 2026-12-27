import { listLineConnectBrokenStretches } from "@/games/line-connect/ui/board/LineConnectFigure/broken-stretches";

describe("listLineConnectBrokenStretches", () => {
  const cases = [
    [
      "途中が切れたとき、残った両側の端までを返す",
      [
        [0, 1],
        [4, 3],
      ],
      [[1, 2, 3]],
    ],
    ["すべて残っているとき、何も返さない", [[0, 1, 2, 3, 4]], []],
    ["何も残っていないとき、道筋を全部返す", [], [[0, 1, 2, 3, 4]]],
    [
      "2か所が切れたとき、2つに分けて返す",
      [[0], [4], [1, 2]],
      [
        [0, 1],
        [2, 3, 4],
      ],
    ],
  ] as const;

  test.each(cases)("%sこと", (_, remainingPaths, expected) => {
    const stretches = listLineConnectBrokenStretches(
      [0, 1, 2, 3, 4],
      remainingPaths,
    );

    expect(stretches).toEqual(expected);
  });
});
