import { readFileSync } from "node:fs";
import { kotobaAteAnalysisScope } from "@/games/kotoba-ate/difficulty";
import { analyzeKotobaAteDifficulty } from "@/games/kotoba-ate/problem/difficulty-analysis";
import { parseKotobaAteAnswerWords } from "@/games/kotoba-ate/problem/generation/answer-words";
import { createKotobaAteMarkTable } from "@/games/kotoba-ate/problem/generation/mark-table";
import researchCases from "@/games/kotoba-ate/problem/generation/research-difficulty-cases.json";

const answerWords = parseKotobaAteAnswerWords(
  readFileSync(
    new URL("./generation/answer-words.tsv", import.meta.url),
    "utf8",
  ),
);
const table = createKotobaAteMarkTable(answerWords.map(({ word }) => word));

type ResearchCase = [
  opener: string,
  answer: string,
  candidateCount: number,
  lookalikeCount: number | null,
  guaranteedGuessCount: number | null,
  targetGuessCount: number | null,
  outcome: string,
];

const cases = researchCases.cases as ResearchCase[];

describe("analyzeKotobaAteDifficulty", () => {
  const analyses = cases.map(([opener, answer]) =>
    analyzeKotobaAteDifficulty(
      { opener, answer },
      table,
      kotobaAteAnalysisScope,
    ),
  );

  test("期待値の組のすべてで、残る言葉・似た言葉・当て終わる回数・目安が一致すること", () => {
    // 期待値は、レベルに当たらない組の似た言葉と回数を持たないことがある。
    const expected = cases.map(
      ([
        ,
        ,
        candidateCount,
        lookalikeCount,
        guaranteedGuessCount,
        targetGuessCount,
      ]) => ({
        status: "analyzed",
        candidateCount,
        lookalikeCount: lookalikeCount ?? expect.any(Number),
        narrowing:
          guaranteedGuessCount === null
            ? expect.toSatisfy(() => true)
            : { guaranteedGuessCount, targetGuessCount },
      }),
    );
    expect(analyses).toEqual(expected);
  });

  test("残る言葉が範囲を超えて多い組は、絞り切るまでを調べないこと", () => {
    const [opener, answer] = cases.find(
      ([, , candidateCount]) =>
        candidateCount > kotobaAteAnalysisScope.maximumCandidateCount,
    )!;

    const analysis = analyzeKotobaAteDifficulty(
      { opener, answer },
      table,
      kotobaAteAnalysisScope,
    );

    expect(analysis).toMatchObject({ status: "analyzed", narrowing: null });
  });

  test.each([
    ["一覧に無い言葉", { opener: "あんぜん", answer: "んんんん" }],
    ["答えと同じ最初の1語", { opener: "あんぜん", answer: "あんぜん" }],
  ])("%s の問題を成り立たないとすること", (_, problem) => {
    const analysis = analyzeKotobaAteDifficulty(
      problem,
      table,
      kotobaAteAnalysisScope,
    );

    expect(analysis).toEqual({ status: "invalid" });
  });
});
