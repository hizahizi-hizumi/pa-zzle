import { analyzeNurikabeDifficulty } from "@/games/nurikabe/problem/difficulty-analysis";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";

describe("analyzeNurikabeDifficulty", () => {
  const solvableProblem = parseNurikabeClueRows([
    ".......",
    "...5.2.",
    ".......",
    ".1.....",
    "....1..",
    "1..2.3.",
    ".......",
  ]);
  // 答えは中央の 2×2 を島にする1つ。
  const unreadableProblem = parseNurikabeClueRows([
    "....",
    "..4.",
    "....",
    "....",
  ]);
  const invalidCases = [
    [
      "答えが2つ以上の",
      "multiple-solutions",
      parseNurikabeClueRows(["...", ".2.", "..."]),
    ],
    ["答えが無い", "no-solution", parseNurikabeClueRows(["2.", ".2"])],
    [
      "始めからルールに反する",
      "no-solution",
      parseNurikabeClueRows(["11.", "...", "..."]),
    ],
  ] as const;

  test("読むモデルで解き切れる問題の特徴と規模を返すこと", () => {
    const analysis = analyzeNurikabeDifficulty(solvableProblem);

    expect(analysis).toMatchObject({
      status: "analyzed",
      scale: { width: 7, height: 7, clueCount: 7, maximumClue: 5 },
      features: { maximumTier: 2 },
    });
  });

  test.each(invalidCases)(
    "%s問題を、%s の理由で不成立にすること",
    (_, reason, problem) => {
      const analysis = analyzeNurikabeDifficulty(problem);

      expect(analysis).toMatchObject({ status: "invalid", reason });
    },
  );

  test("答えが1つでも読むモデルで解き切れない問題を、評価不能にすること", () => {
    const analysis = analyzeNurikabeDifficulty(unreadableProblem);

    expect(analysis).toEqual({
      status: "unsupported",
      scale: { width: 4, height: 4, clueCount: 1, maximumClue: 4 },
    });
  });
});
