import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import { listLightSpreads } from "@/games/lights-off/ui/board/light-spread";

const { board } = parseLightsOffGrid(["---", "--.", "---"]);

describe("listLightSpreads", () => {
  test("押した窓は真ん中から、隣の窓は押した窓に近い辺から動かし、穴を除くこと", () => {
    const spreads = listLightSpreads(board, 4);

    expect(spreads).toEqual([
      { cellIndex: 4, from: "center" },
      { cellIndex: 1, from: "bottom" },
      { cellIndex: 3, from: "right" },
      { cellIndex: 7, from: "top" },
    ]);
  });
});
