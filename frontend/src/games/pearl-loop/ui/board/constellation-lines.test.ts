import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import {
  _private,
  getConstellationPath,
} from "@/games/pearl-loop/ui/board/constellation-lines";

const { listLinesBetweenPearls } = _private;

/** 3列2行の輪。マスの番号は左上から 0〜5。 */
const loopCells = [0, 1, 2, 5, 4, 3];

describe("listLinesBetweenPearls", () => {
  test.each([
    [
      "真珠が2つの輪",
      [".W.", "..B"],
      [
        [1, 2, 5],
        [5, 4, 3, 0, 1],
      ],
    ],
    ["真珠が1つの輪", ["...", "..B"], [[5, 4, 3, 0, 1, 2, 5]]],
    ["真珠の無い輪", ["...", "..."], []],
  ])("%sを、真珠から次の真珠までに分けること", (_, rows, expected) => {
    const lines = listLinesBetweenPearls(parsePearlLoopBoard(rows), loopCells);

    expect(lines).toEqual(expected);
  });
});

describe("getConstellationPath", () => {
  test("どの線も、両端の真珠の手前で途切れさせること", () => {
    const path = getConstellationPath(
      parsePearlLoopBoard([".W.", "..B"]),
      loopCells,
      0.4,
    );

    expect(path).toBe(
      "M1.9 0.5L2.26 0.5Q2.5 0.5 2.5 0.74L2.5 1.1M2.1 1.5L1.74 1.5Q1.5 1.5 1.26 1.5L0.74 1.5Q0.5 1.5 0.5 1.26L0.5 0.74Q0.5 0.5 0.74 0.5L1.1 0.5",
    );
  });
});
