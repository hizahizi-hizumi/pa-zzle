import { analyzeLightUpBoardRows } from "@/games/light-up/problem/difficulty-analysis";
import researchCases from "@/games/light-up/problem/generation/research-difficulty-cases.json";

type ResearchFeatures = (typeof researchCases.cases)[number]["features"];

/** 調査の値と比べる量。比率は浮動小数の誤差を許して比べる。 */
const ratioKeys = new Set([
  "unnumberedBlackShare",
  "lightBulbShare",
  "firstStallDecidedRatio",
  "entryRatio",
]);

function expectResearchValues(
  { status: _, ...features }: ResearchFeatures,
  exactNodeCount: number | undefined,
): Record<string, unknown> {
  return {
    status: "analyzed",
    ...Object.fromEntries(
      Object.entries(features).map(([key, value]) => [
        key,
        ratioKeys.has(key) ? expect.closeTo(Number(value), 12) : value,
      ]),
    ),
    ...(exactNodeCount === undefined ? {} : { exactNodeCount }),
  };
}

function pickAnalyzedValues(
  analysis: ReturnType<typeof analyzeLightUpBoardRows>,
  expected: Record<string, unknown>,
): Record<string, unknown> {
  const values: Record<string, unknown> =
    analysis.status === "analyzed"
      ? { ...analysis.scale, ...analysis.reading }
      : {};
  return {
    status: analysis.status,
    ...Object.fromEntries(
      Object.keys(expected)
        .filter((key) => key !== "status")
        .map((key) => [key, values[key]]),
    ),
  };
}

describe("analyzeLightUpBoardRows", () => {
  const cases = researchCases.cases.map(
    ({ source, rows, features, ...researchCase }) =>
      [
        source,
        rows,
        expectResearchValues(
          features,
          "exactNodeCount" in researchCase
            ? researchCase.exactNodeCount
            : undefined,
        ),
      ] as const,
  );

  test.each(cases)(
    "調査と同じ規模・読みの量・一意性の探索の局面の数になること（%s）",
    (_, rows, expected) => {
      const analysis = analyzeLightUpBoardRows(rows);

      const measured = pickAnalyzedValues(analysis, expected);

      expect(measured).toEqual(expected);
    },
  );

  const invalidCases = [
    ["答えが2つある盤面", ["..", ".."]],
    ["答えの無い盤面", ["1#", "#."]],
  ] as const;

  test.each(invalidCases)("%s を成り立たない盤面とすること", (_, rows) => {
    const analysis = analyzeLightUpBoardRows(rows);

    expect(analysis).toEqual({ status: "invalid" });
  });
});
