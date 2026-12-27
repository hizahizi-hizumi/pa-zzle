import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import {
  createKotobaAteProblemIdentity,
  type KOTOBA_ATE_GENERATOR_VERSION,
  type KotobaAteIdentifiedProblem,
  type KotobaAteProblem,
  type KotobaAteProblemIdentity,
} from "@/games/kotoba-ate/problem/problem";
import problemPoolJson from "@/games/kotoba-ate/problem/problem-pool.json";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

export type KotobaAteProblemPoolEntry = KotobaAteProblem & {
  answerSpelling: string;
};

export type KotobaAtePooledProblem = KotobaAteIdentifiedProblem & {
  answerSpelling: string;
};

type EncodedPoolEntry = readonly [
  answer: string,
  answerSpelling: string,
  /** 開けて見せる文字の場所。左から1で始まる。 */
  openedPosition: number,
];

export type KotobaAteProblemPool = {
  generatorVersion: typeof KOTOBA_ATE_GENERATOR_VERSION;
  levels: Record<KotobaAteDifficulty, readonly EncodedPoolEntry[]>;
};

export function encodeKotobaAtePoolEntry({
  answer,
  answerSpelling,
  openedIndex,
}: KotobaAteProblemPoolEntry): EncodedPoolEntry {
  return [answer, answerSpelling, openedIndex + 1];
}

function decodePoolEntry([
  answer,
  answerSpelling,
  openedPosition,
]: EncodedPoolEntry): KotobaAteProblemPoolEntry {
  return { answer, answerSpelling, openedIndex: openedPosition - 1 };
}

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
  answer,
  openedIndex,
  answerSpelling,
}: KotobaAteProblemPoolEntry): KotobaAtePooledProblem {
  const problem = { answer, openedIndex };
  return {
    problem,
    identity: createKotobaAteProblemIdentity(problem),
    answerSpelling,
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
  openedIndex: number;
  openedKana: KotobaAteKana;
};

export function findKotobaAtePoolProblemFeatures(
  difficulty: KotobaAteDifficulty,
  problemId: string,
): KotobaAteProblemFeatures | null {
  const entry = findKotobaAtePoolEntryByProblemId(difficulty, problemId);
  return entry
    ? {
        openedIndex: entry.openedIndex,
        openedKana: entry.answer[entry.openedIndex]!,
      }
    : null;
}
