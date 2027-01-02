import { countPipePuzzleSolutions } from "@/games/pipe-puzzle/problem/generation/exact-solver";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";

describe("countPipePuzzleSolutions", () => {
  const cases = [
    ["つなぎ方が1通りの盤", ["┌─╴", "├╴╷", "└─┘"], 1],
    ["つなぎ方が2通りの盤", ["╷┌┐╷", "└┤├┘", "╶┘└╴"], 2],
    ["行き止まりどうしで閉じてしまう盤", ["╶╴╷", "╶╴╵"], 0],
    ["輪になってしまう盤", ["┌┐", "└┘"], 0],
  ] as const;

  test.each(cases)("%sの答えの数を数えること", (_, rows, expected) => {
    const count = countPipePuzzleSolutions(parsePipePuzzleGrid(rows).board);

    expect(count).toBe(expected);
  });
});
