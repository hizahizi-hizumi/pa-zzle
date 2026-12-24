import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import {
  createKotobaAteProblemIdentity,
  type KOTOBA_ATE_GENERATOR_VERSION,
  type KotobaAteIdentifiedProblem,
  type KotobaAteProblem,
  type KotobaAteProblemIdentity,
} from "@/games/kotoba-ate/problem/problem";
import problemPoolJson from "@/games/kotoba-ate/problem/problem-pool.json";
import { markKotobaAteWord } from "@/games/kotoba-ate/puzzle/rules";
import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex, type ProblemId } from "@/games/problem-id";

export type KotobaAteProblemPoolEntry = KotobaAteProblem & {
  answerSpelling: string;
  /** 最初の1語の色に合う、答えの一覧の言葉の数。 */
  candidateCount: number;
  /** 色に合う言葉のうち、答えと同じ1か所だけが違う言葉の数。 */
  lookalikeCount: number;
  targetGuessCount: number;
};

export type KotobaAtePooledProblem = KotobaAteIdentifiedProblem & {
  answerSpelling: string;
  targetGuessCount: number;
};

type EncodedPoolEntry = readonly [
  opener: string,
  answer: string,
  answerSpelling: string,
  candidateCount: number,
  lookalikeCount: number,
  targetGuessCount: number,
];

export type KotobaAteProblemPool = {
  generatorVersion: typeof KOTOBA_ATE_GENERATOR_VERSION;
  levels: Record<KotobaAteDifficulty, readonly EncodedPoolEntry[]>;
};

export function encodeKotobaAtePoolEntry({
  opener,
  answer,
  answerSpelling,
  candidateCount,
  lookalikeCount,
  targetGuessCount,
}: KotobaAteProblemPoolEntry): EncodedPoolEntry {
  return [
    opener,
    answer,
    answerSpelling,
    candidateCount,
    lookalikeCount,
    targetGuessCount,
  ];
}

function decodePoolEntry([
  opener,
  answer,
  answerSpelling,
  candidateCount,
  lookalikeCount,
  targetGuessCount,
]: EncodedPoolEntry): KotobaAteProblemPoolEntry {
  return {
    opener,
    answer,
    answerSpelling,
    candidateCount,
    lookalikeCount,
    targetGuessCount,
  };
}

/** 生成時にレベルと、回数以内に当て切れることを確かめた問題集（`generate:kotoba-ate-pool`）。 */
const { levels } = problemPoolJson as unknown as KotobaAteProblemPool;

const problemPool: Readonly<
  Record<KotobaAteDifficulty, readonly KotobaAteProblemPoolEntry[]>
> = {
  "1": levels["1"].map(decodePoolEntry),
  "2": levels["2"].map(decodePoolEntry),
  "3": levels["3"].map(decodePoolEntry),
  "4": levels["4"].map(decodePoolEntry),
  "5": levels["5"].map(decodePoolEntry),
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
  opener: KotobaAteWord;
  includedKanaCount: number;
  exactKanaCount: number;
};

export function measureKotobaAteProblemFeatures({
  opener,
  answer,
}: KotobaAteProblem): KotobaAteProblemFeatures {
  const marks = markKotobaAteWord(opener, answer);
  return {
    opener,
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
