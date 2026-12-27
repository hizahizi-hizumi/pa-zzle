import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  isLineConnectSolved,
  listLineConnectLeftoverCells,
} from "@/games/line-connect/puzzle/rules";
import { createConnectedLineConnectLine } from "@/games/line-connect/puzzle/state";

const board = parseLineConnectBoard(["A..A", "B...", "..C.", ".CB."]);
const line1 = createConnectedLineConnectLine([0, 1, 2, 3]);
const line2 = createConnectedLineConnectLine([4, 5, 6, 7, 11, 15, 14]);
const line3 = createConnectedLineConnectLine([10, 9, 8, 12, 13]);
const shortLine3 = createConnectedLineConnectLine([10, 9, 13]);

describe("isLineConnectSolved", () => {
  const cases = [
    ["全部つながり全部のマスが埋まった盤面", [line1, line2, line3], true],
    ["マスが余った盤面", [line1, line2, shortLine3], false],
    ["線の無い組が残る盤面", [line1, line2, [[], []]], false],
    [
      "マスは埋まっても、両側の線が触れていない盤面",
      [
        line1,
        line2,
        [
          [10, 9, 8],
          [13, 12],
        ],
      ],
      false,
    ],
    [
      "同じマスを2本の線が通る盤面",
      [line1, createConnectedLineConnectLine([4, 5, 9, 13, 14]), line3],
      false,
    ],
    [
      "離れたマスへ飛ぶ線のある盤面",
      [line1, line2, createConnectedLineConnectLine([10, 8, 9, 12, 13])],
      false,
    ],
    [
      "ほかの組の丸を通る線のある盤面",
      [createConnectedLineConnectLine([0, 4, 5, 1, 2, 3]), line2, line3],
      false,
    ],
    [
      "別の組の丸から始まる線のある盤面",
      [createConnectedLineConnectLine([1, 2, 3]), line2, line3],
      false,
    ],
  ] as const;

  test.each(cases)("%sを判定すること", (_, lines, expected) => {
    const solved = isLineConnectSolved(board, lines);

    expect(solved).toBe(expected);
  });
});

describe("listLineConnectLeftoverCells", () => {
  const cases = [
    ["全部つないで余ったマス", [line1, line2, shortLine3], [8, 12]],
    ["つないでいない組がある盤面の空き", [line1, line2, [[10, 9], []]], []],
    ["完成した盤面の空き", [line1, line2, line3], []],
  ] as const;

  test.each(cases)("%sを返すこと", (_, lines, expected) => {
    const cells = listLineConnectLeftoverCells(board, lines);

    expect(cells).toEqual(expected);
  });
});
