import { countKotobaAteCarefulGuesses } from "@/games/kotoba-ate/problem/generation/careful-narrowing";
import {
  type KotobaAteMarkTable,
  listKotobaAteMatchingWords,
} from "@/games/kotoba-ate/problem/generation/mark-table";
import {
  KOTOBA_ATE_WORD_LENGTH,
  type KotobaAteWord,
} from "@/games/kotoba-ate/puzzle/word";

/** 最初の1語を見せて始める問題。 */
export type KotobaAteOpenerProblem = {
  opener: KotobaAteWord;
  answer: KotobaAteWord;
};

export type KotobaAteCandidateFeatures = {
  /** 最初の1語の印に合う言葉の数。答えも数える。 */
  candidateCount: number;
  /** 印に合う言葉のうち、答えと同じ1か所だけが違う言葉の数。答えも数え、最も多い場所で数える。 */
  lookalikeCount: number;
};

export type KotobaAteNarrowingFeatures = {
  /** 印に合う言葉のどれが答えでも、よく絞れば当て終わる回数。 */
  guaranteedGuessCount: number;
  /** よく絞る人が、印に合う言葉のそれぞれを当てる回数の平均の切り上げ。 */
  targetGuessCount: number;
};

export type KotobaAteCandidateAnalysis = KotobaAteCandidateFeatures & {
  candidates: readonly number[];
};

export type KotobaAteDifficultyAnalysis =
  | { status: "invalid" }
  | ({
      status: "analyzed";
      /** 印に合う言葉が範囲を超えて多く、絞り切るまでを調べていなければ `null`。 */
      narrowing: KotobaAteNarrowingFeatures | null;
    } & KotobaAteCandidateFeatures);

export type KotobaAteAnalysisScope = {
  maximumCandidateCount: number;
};

export function countKotobaAteLookalikes(
  words: readonly KotobaAteWord[],
  candidates: readonly number[],
  answer: KotobaAteWord,
): number {
  const counts = Array.from({ length: KOTOBA_ATE_WORD_LENGTH }, (_, position) =>
    candidates.reduce((count, candidate) => {
      const word = words[candidate]!;
      return word.slice(0, position) === answer.slice(0, position) &&
        word.slice(position + 1) === answer.slice(position + 1)
        ? count + 1
        : count;
    }, 0),
  );
  return Math.max(...counts);
}

export function analyzeKotobaAteCandidates(
  { opener, answer }: KotobaAteOpenerProblem,
  table: KotobaAteMarkTable,
): KotobaAteCandidateAnalysis | null {
  const openerIndex = table.indexByWord.get(opener);
  const answerIndex = table.indexByWord.get(answer);
  if (
    openerIndex === undefined ||
    answerIndex === undefined ||
    openerIndex === answerIndex
  ) {
    return null;
  }
  const candidates = listKotobaAteMatchingWords(
    table,
    [...table.words.keys()],
    openerIndex,
    answerIndex,
  );
  return {
    candidates,
    candidateCount: candidates.length,
    lookalikeCount: countKotobaAteLookalikes(table.words, candidates, answer),
  };
}

export function analyzeKotobaAteNarrowing(
  candidates: readonly number[],
  table: KotobaAteMarkTable,
): KotobaAteNarrowingFeatures {
  const [expected, worst] = (["expected", "worst"] as const).map((aim) =>
    countKotobaAteCarefulGuesses(table, candidates, {
      aim,
      probesOtherWords: true,
    }),
  );
  const guessCountSum = expected!.reduce((sum, count) => sum + count, 0);
  return {
    guaranteedGuessCount: Math.min(Math.max(...expected!), Math.max(...worst!)),
    targetGuessCount: Math.ceil(guessCountSum / candidates.length),
  };
}

export function analyzeKotobaAteDifficulty(
  problem: KotobaAteOpenerProblem,
  table: KotobaAteMarkTable,
  { maximumCandidateCount }: KotobaAteAnalysisScope,
): KotobaAteDifficultyAnalysis {
  const analysis = analyzeKotobaAteCandidates(problem, table);
  if (analysis === null) {
    return { status: "invalid" };
  }
  const { candidates, candidateCount, lookalikeCount } = analysis;
  return {
    status: "analyzed",
    candidateCount,
    lookalikeCount,
    narrowing:
      candidateCount <= maximumCandidateCount
        ? analyzeKotobaAteNarrowing(candidates, table)
        : null,
  };
}
