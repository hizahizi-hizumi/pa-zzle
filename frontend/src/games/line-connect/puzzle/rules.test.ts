import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  isLineConnectSolved,
  listLineConnectLeftoverCells,
} from "@/games/line-connect/puzzle/rules";

const board = parseLineConnectBoard(["A..A", "B...", "..C.", ".CB."]);
const line1 = [0, 1, 2, 3];
const line2 = [4, 5, 6, 7, 11, 15, 14];
const line3 = [10, 9, 8, 12, 13];

describe("isLineConnectSolved", () => {
  const cases = [
    ["全部つながり全部のマスが埋まった盤面", [line1, line2, line3], true],
    [
      "どちらの丸から引いた線も混ざる盤面",
      [line1.toReversed(), line2, line3.toReversed()],
      true,
    ],
    ["マスが余った盤面", [line1, line2, [10, 9, 13]], false],
    ["つないでいない組が残る盤面", [line1, line2, []], false],
    ["丸まで届かない線のある盤面", [line1, line2, [10, 9, 8, 12]], false],
    ["同じマスを2本の線が通る盤面", [line1, [4, 5, 9, 13, 14], line3], false],
    ["離れたマスへ飛ぶ線のある盤面", [line1, line2, [10, 8, 9, 12, 13]], false],
    [
      "ほかの組の丸を通る線のある盤面",
      [
        [0, 4, 5, 1, 2, 3],
        [6, 7, 11, 15, 14],
        [10, 9, 8, 12, 13],
      ],
      false,
    ],
    ["別の組の丸から始まる線のある盤面", [line2, line1, line3], false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, lines, expected) => {
    const solved = isLineConnectSolved(board, lines);

    expect(solved).toBe(expected);
  });
});

describe("listLineConnectLeftoverCells", () => {
  const cases = [
    ["全部つないで余ったマス", [line1, line2, [10, 9, 13]], [8, 12]],
    ["つないでいない組がある盤面の空き", [line1, line2, [10, 9]], []],
    ["完成した盤面の空き", [line1, line2, line3], []],
  ] as const;

  test.each(cases)("%sを返すこと", (_, lines, expected) => {
    const cells = listLineConnectLeftoverCells(board, lines);

    expect(cells).toEqual(expected);
  });
});
