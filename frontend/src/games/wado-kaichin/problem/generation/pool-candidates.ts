import {
  assessWadoKaichinDifficulty,
  type WadoKaichinDifficulty,
  type WadoKaichinDifficultyAssessment,
} from "@/games/wado-kaichin/difficulty";
import {
  analyzeWadoKaichinDifficulty,
  type WadoKaichinAnalysisWords,
  type WadoKaichinLevelFeatures,
} from "@/games/wado-kaichin/problem/difficulty-analysis";
import type { WadoKaichinSurroundings } from "@/games/wado-kaichin/puzzle/rules";

export type WadoKaichinPoolCandidate = {
  answer: string;
  surroundings: WadoKaichinSurroundings;
  features: WadoKaichinLevelFeatures;
};

/** 真ん中に同じ字が入る熟語。 */
export type WadoKaichinAnswerWords = {
  answer: string;
  /** 答えの前に来る漢字。 */
  before: readonly string[];
  /** 答えの後に来る漢字。 */
  after: readonly string[];
};

/** 左と上、右と下の4つの熟語を作れる字だけを、文字コード順に返す。 */
export function groupWadoKaichinWordsByAnswer(
  words: readonly string[],
): WadoKaichinAnswerWords[] {
  const beforeByAnswer = Map.groupBy(words, ([, second = ""]) => second);
  const afterByAnswer = Map.groupBy(words, ([first = ""]) => first);
  return [...beforeByAnswer]
    .map(([answer, wordsBefore]) => ({
      answer,
      before: wordsBefore.map(([first = ""]) => first).sort(),
      after: (afterByAnswer.get(answer) ?? [])
        .map(([, second = ""]) => second)
        .sort(),
    }))
    .filter(({ before, after }) => before.length >= 2 && after.length >= 2)
    .sort((left, right) => (left.answer < right.answer ? -1 : 1));
}

function listPairs(kanji: readonly string[]): [string, string][] {
  return kanji.flatMap((first, index) =>
    kanji.slice(index + 1).map((second): [string, string] => [first, second]),
  );
}

/** 左と上、右と下の入れ替えを除いた全部の4字を、分析して分類する。 */
export function assessWadoKaichinAnswer(
  { answer, before, after }: WadoKaichinAnswerWords,
  words: WadoKaichinAnalysisWords,
): {
  outcomes: Map<string, number>;
  candidates: Map<WadoKaichinDifficulty, WadoKaichinPoolCandidate[]>;
} {
  const outcomes = new Map<string, number>();
  const candidates = new Map<
    WadoKaichinDifficulty,
    WadoKaichinPoolCandidate[]
  >();
  const pairsAfter = listPairs(after);
  for (const [left, top] of listPairs(before)) {
    for (const [right, bottom] of pairsAfter) {
      const surroundings = { left, top, right, bottom };
      const analysis = analyzeWadoKaichinDifficulty(surroundings, words);
      const assessment = assessWadoKaichinDifficulty(analysis);
      const outcome = describeWadoKaichinOutcome(assessment);
      outcomes.set(outcome, (outcomes.get(outcome) ?? 0) + 1);
      if (
        analysis.status === "analyzed" &&
        assessment.status === "classified"
      ) {
        const { features } = analysis;
        const ofLevel = candidates.get(assessment.difficulty) ?? [];
        ofLevel.push({ answer, surroundings, features });
        candidates.set(assessment.difficulty, ofLevel);
      }
    }
  }
  return { outcomes, candidates };
}

/** 分類したレベルか、分類しなかった理由。 */
export function describeWadoKaichinOutcome(
  assessment: WadoKaichinDifficultyAssessment,
): string {
  switch (assessment.status) {
    case "classified":
      return assessment.difficulty;
    case "out-of-range":
      return assessment.reason;
    case "unsupported":
    case "invalid":
      return assessment.status;
  }
}
