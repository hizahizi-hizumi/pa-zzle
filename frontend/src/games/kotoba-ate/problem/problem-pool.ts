import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import {
  createKotobaAteProblemIdentity,
  type KotobaAteIdentifiedProblem,
  type KotobaAteProblem,
  type KotobaAteProblemIdentity,
} from "@/games/kotoba-ate/problem/problem";
import { markKotobaAteWord } from "@/games/kotoba-ate/puzzle/rules";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex, type ProblemId } from "@/games/problem-id";

export type KotobaAteProblemPoolEntry = KotobaAteProblem & {
  answerSpelling: string;
  targetGuessCount: number;
};

export type KotobaAtePooledProblem = KotobaAteIdentifiedProblem & {
  answerSpelling: string;
  targetGuessCount: number;
};

const problemPool: Readonly<
  Record<KotobaAteDifficulty, readonly KotobaAteProblemPoolEntry[]>
> = {
  "1": [
    {
      opener: "しょうとう",
      answer: "しゅくじょ",
      answerSpelling: "淑女",
      targetGuessCount: 3,
    },
  ],
  "2": [
    {
      opener: "おんじょう",
      answer: "やりなおし",
      answerSpelling: "やり直し",
      targetGuessCount: 3,
    },
  ],
  "3": [
    {
      opener: "じょうやく",
      answer: "ちょくせん",
      answerSpelling: "直線",
      targetGuessCount: 4,
    },
  ],
  "4": [
    {
      opener: "けんしゅう",
      answer: "かいじゅう",
      answerSpelling: "怪獣",
      targetGuessCount: 4,
    },
  ],
  "5": [
    {
      opener: "へんじょう",
      answer: "きんきゅう",
      answerSpelling: "緊急",
      targetGuessCount: 5,
    },
  ],
};

export function toKotobaAtePooledProblem({
  opener,
  answer,
  answerSpelling,
  targetGuessCount,
}: KotobaAteProblemPoolEntry): KotobaAtePooledProblem {
  const problem = { opener, answer };
  return {
    problem,
    identity: createKotobaAteProblemIdentity(problem),
    answerSpelling,
    targetGuessCount,
  };
}

export function listKotobaAtePoolEntries(
  difficulty: KotobaAteDifficulty,
): readonly KotobaAteProblemPoolEntry[] {
  return problemPool[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool,
  createKotobaAteProblemIdentity,
);

export function findKotobaAtePoolEntryByProblemId(
  difficulty: KotobaAteDifficulty,
  problemId: string,
): KotobaAteProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

export function findKotobaAtePoolEntry({
  seed,
}: KotobaAteProblemIdentity): KotobaAteProblemPoolEntry | null {
  return (
    Object.values(problemPool)
      .flat()
      .find((entry) => createKotobaAteProblemIdentity(entry).seed === seed) ??
    null
  );
}

export function listKotobaAtePoolProblemIds(
  difficulty: KotobaAteDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export type KotobaAteProblemFeatures = {
  includedKanaCount: number;
  exactKanaCount: number;
};

export function measureKotobaAteProblemFeatures({
  opener,
  answer,
}: KotobaAteProblem): KotobaAteProblemFeatures {
  const marks = markKotobaAteWord(opener, answer);
  return {
    includedKanaCount: marks.filter((mark) => mark !== "absent").length,
    exactKanaCount: marks.filter((mark) => mark === "exact").length,
  };
}

export function findKotobaAtePoolProblemFeatures(
  difficulty: KotobaAteDifficulty,
  problemId: string,
): KotobaAteProblemFeatures | null {
  const entry = findKotobaAtePoolEntryByProblemId(difficulty, problemId);
  return entry ? measureKotobaAteProblemFeatures(entry) : null;
}

export const kotobaAteProblemFeatureAxes = [
  {
    id: "included-kana-count",
    getValue({ includedKanaCount }) {
      return createCountFeatureValue(includedKanaCount);
    },
  },
  {
    id: "exact-kana-count",
    getValue({ exactKanaCount }) {
      return createCountFeatureValue(exactKanaCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<KotobaAteProblemFeatures>[];

export type KotobaAteProblemFeatureAxisId =
  (typeof kotobaAteProblemFeatureAxes)[number]["id"];
