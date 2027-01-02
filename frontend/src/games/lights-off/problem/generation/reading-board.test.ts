import {
  countChaseStarts,
  getLightsOffReadingBoard,
} from "@/games/lights-off/problem/generation/reading-board";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";

describe("countChaseStarts", () => {
  const cases = [
    [
      "穴の無い盤では、追い始める辺のマスだけを",
      parseLightsOffGrid(["-#-", "#-#", "-#-"]),
      1,
    ],
    ["穴のすぐ先のマスも", parseLightsOffGrid(["-#-", "#.#", "-#-"]), 2],
    [
      "押すマスの無い辺から追えるなら、0と",
      parseLightsOffGrid(["---", "-.-", "-#-"]),
      0,
    ],
  ] as const;

  test.each(cases)("%s数えること", (_, { board, flags }, expected) => {
    const count = countChaseStarts(
      getLightsOffReadingBoard(board),
      listFlaggedLightsOffCells(flags),
    );

    expect(count).toBe(expected);
  });
});
