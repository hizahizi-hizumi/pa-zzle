import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";
import { createTentsBoardView } from "@/games/tents/session/session";
import {
  getTentsClearStepCount,
  listTentsClearPairs,
} from "@/games/tents/ui/board/clear/clear-steps";

describe("getTentsClearStepCount", () => {
  const cases = [
    [2, 2],
    [6, 3],
    [16, 4],
    [21, 5],
    [30, 5],
  ] as const;

  test.each(cases)("%s 張りを %s 段に分けること", (tentCount, expected) => {
    const result = getTentsClearStepCount(tentCount);

    expect(result).toBe(expected);
  });
});

describe("listTentsClearPairs", () => {
  const { board, solution } = parseTentsSolvedLayout([
    "TA.AT",
    ".....",
    "AT..T",
    "..ATA",
    ".....",
  ]);

  test("組になる木を添えて、テントを上の行から並べ、段と段の中の順を付けること", () => {
    const clearPairs = listTentsClearPairs(
      createTentsBoardView(board, solution),
    );

    expect(clearPairs).toEqual([
      { treeIndex: 0, tentIndex: 1, step: 0, orderInStep: 0 },
      { treeIndex: 4, tentIndex: 3, step: 0, orderInStep: 1 },
      { treeIndex: 11, tentIndex: 10, step: 1, orderInStep: 0 },
      { treeIndex: 18, tentIndex: 17, step: 1, orderInStep: 1 },
      { treeIndex: 14, tentIndex: 19, step: 2, orderInStep: 0 },
    ]);
  });
});
