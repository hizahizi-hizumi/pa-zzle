import {
  checkLineConnectSolution,
  findOtherLineConnectSolution,
} from "@/games/line-connect/problem/generation/exact-solver";
import { getLineConnectReadingGrid } from "@/games/line-connect/problem/generation/reading-grid";
import researchCases from "@/games/line-connect/problem/generation/research-cases.json";
import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";

const nodeLimit = 200_000;

function prepare(rows: readonly string[]) {
  const { width, height, pairs } = parseLineConnectBoard(rows);
  return { grid: getLineConnectReadingGrid(width, height), pairs };
}

describe("findOtherLineConnectSolution", () => {
  test.each(researchCases.cases)(
    "調査の解探索と同じ局面の数で、別の答えが無いと分かること（$source）",
    ({ rows, lines, otherSolutionNodeCount }) => {
      const { grid, pairs } = prepare(rows);

      const other = findOtherLineConnectSolution(grid, pairs, lines, {
        nodeLimit,
      });

      expect(other).toEqual({
        status: "none",
        nodeCount: otherSolutionNodeCount,
      });
    },
  );

  test.each(researchCases.cases)(
    "丸の組を知らないとして、別の埋め方の有無が調査と同じになること（$source）",
    ({ rows, lines, hasUnpairedFilling }) => {
      const { grid, pairs } = prepare(rows);

      const other = findOtherLineConnectSolution(grid, pairs, lines, {
        nodeLimit: 20_000,
        hidesPairs: true,
      });

      expect(other.status === "found").toBe(hasUnpairedFilling);
    },
  );
});

describe("checkLineConnectSolution", () => {
  const [{ rows: uniqueRows, lines: uniqueLines }] = researchCases.cases as [
    (typeof researchCases.cases)[number],
  ];

  test("答えが1通りの盤面の、答えの線を返すこと", () => {
    const { grid, pairs } = prepare(uniqueRows);

    const check = checkLineConnectSolution(grid, pairs, nodeLimit);

    expect(check).toEqual({ status: "unique", lines: uniqueLines });
  });

  const invalidCases = [
    ["線が横切る盤面", ["AB", "BA"], nodeLimit, "no-solution"],
    [
      "引き方が2通りある盤面",
      ["A..", "...", "..A"],
      nodeLimit,
      "multiple-solutions",
    ],
    ["局面の上限に達する盤面", ["A..", "...", "..A"], 0, "search-limit"],
  ] as const;

  test.each(invalidCases)("%sを区別すること", (_, rows, limit, expected) => {
    const { grid, pairs } = prepare(rows);

    const check = checkLineConnectSolution(grid, pairs, limit);

    expect(check).toEqual({ status: expected });
  });
});
