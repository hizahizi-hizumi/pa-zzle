import { readFileSync } from "node:fs";
import {
  assessKotobaAteDifficulty,
  classifyKotobaAteProblem,
  findKotobaAteLevel,
} from "@/games/kotoba-ate/difficulty";
import { parseKotobaAteAnswerWords } from "@/games/kotoba-ate/problem/generation/answer-words";
import { createKotobaAteMarkTable } from "@/games/kotoba-ate/problem/generation/mark-table";
import researchCases from "@/games/kotoba-ate/problem/generation/research-difficulty-cases.json";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";

describe("findKotobaAteLevel", () => {
  test.each([
    ["似た言葉が少なく、残る言葉も少ない", 1, 4, "1"],
    ["レベル1と2の間", 2, 10, null],
    ["似た言葉が少なく、残る言葉が多い", 2, 12, "2"],
    ["レベル2と3の間", 3, 25, null],
    ["似た言葉が混ざる", 4, 60, "3"],
    ["似た言葉が、入れられる回数をわずかに超える", 7, 60, "4"],
    ["似た言葉が、入れられる回数を大きく超える", 10, 60, "5"],
    ["残る言葉が多すぎる", 12, 101, null],
  ])(
    "%s 組のレベルを決めること",
    (_, lookalikeCount, candidateCount, level) => {
      const found = findKotobaAteLevel({ lookalikeCount, candidateCount });

      expect(found).toBe(level);
    },
  );
});

describe("assessKotobaAteDifficulty", () => {
  const analysis = {
    status: "analyzed",
    lookalikeCount: 10,
    candidateCount: 40,
    narrowing: {
      guaranteedGuessCount: KOTOBA_ATE_GUESS_LIMIT,
      targetGuessCount: 4,
    },
  } as const;

  test("ちょうど回数で当て切れる組を、レベルに入れること", () => {
    const assessment = assessKotobaAteDifficulty(analysis);

    expect(assessment).toMatchObject({ status: "classified", difficulty: "5" });
  });

  test.each([
    [
      "回数以内に当て切れない組",
      {
        ...analysis,
        narrowing: {
          ...analysis.narrowing,
          guaranteedGuessCount: KOTOBA_ATE_GUESS_LIMIT + 1,
        },
      },
      { status: "out-of-range", reason: "guess-limit" },
    ],
    [
      "どのレベルにも当たらない組",
      { ...analysis, lookalikeCount: 9 },
      { status: "out-of-range", reason: "unlisted-combination" },
    ],
    [
      "成り立たない問題",
      { status: "invalid" } as const,
      { status: "invalid", reason: "unlisted-word" },
    ],
  ])("%s を、理由を付けて分けること", (_, unlisted, expected) => {
    const assessment = assessKotobaAteDifficulty(unlisted);

    expect(assessment).toEqual(expected);
  });
});

describe("classifyKotobaAteProblem", () => {
  const answerWords = parseKotobaAteAnswerWords(
    readFileSync(
      new URL("./problem/generation/answer-words.tsv", import.meta.url),
      "utf8",
    ),
  );
  const table = createKotobaAteMarkTable(answerWords.map(({ word }) => word));
  const casesByOutcome = Map.groupBy(
    researchCases.cases as [opener: string, answer: string, ...unknown[]][],
    (researchCase) => String(researchCase.at(-1)),
  );

  test.each([...casesByOutcome])(
    "期待値が %s の組を、同じ結果に分けること",
    (outcome, outcomeCases) => {
      const outcomes = outcomeCases.slice(0, 10).map(([opener, answer]) => {
        const assessment = classifyKotobaAteProblem({ opener, answer }, table);
        return assessment.status === "classified"
          ? assessment.difficulty
          : assessment.reason;
      });

      expect(new Set(outcomes)).toEqual(new Set([outcome]));
    },
  );
});
