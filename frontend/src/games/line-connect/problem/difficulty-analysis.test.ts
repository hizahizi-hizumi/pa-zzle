import {
  analyzeLineConnectDifficulty,
  createLineConnectSolveWorkload,
} from "@/games/line-connect/problem/difficulty-analysis";
import researchCases from "@/games/line-connect/problem/generation/research-cases.json";
import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";

function analyze(rows: readonly string[]) {
  return analyzeLineConnectDifficulty({ board: parseLineConnectBoard(rows) });
}

describe("analyzeLineConnectDifficulty", () => {
  test.each(researchCases.cases)(
    "調査と同じ特徴を返すこと（$source）",
    ({ rows, reading }) => {
      const analysis = analyze(rows);

      expect(analysis).toMatchObject({ status: "analyzed", reading });
    },
  );

  const invalidCases = [
    ["線が横切る盤面", ["AB", "BA"], "no-solution"],
    ["引き方が2通りある盤面", ["A..", "...", "..A"], "multiple-solutions"],
  ] as const;

  test.each(invalidCases)("%sを、問題でないとすること", (_, rows, reason) => {
    const analysis = analyze(rows);

    expect(analysis).toEqual({ status: "invalid", reason });
  });
});

describe("createLineConnectSolveWorkload", () => {
  test("手詰まりの数を読みの量、連鎖の数を先読みの量にすること", () => {
    const { rows, reading } = researchCases.cases.find(
      ({ level }) => level === "5",
    )!;
    const analysis = analyze(rows);

    const workload =
      analysis.status === "analyzed"
        ? createLineConnectSolveWorkload(analysis)
        : null;

    expect(workload).toMatchObject({
      cellCount: rows.join("").length,
      readingCount: reading.stallCount,
      lookaheadCount: reading.chainCount,
    });
  });
});
