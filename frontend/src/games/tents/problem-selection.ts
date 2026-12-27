import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";
import type { TentsDifficulty } from "@/games/tents/difficulty";
import {
  isCurrentTentsProblemIdentity,
  type TentsRecordedProblemIdentity,
} from "@/games/tents/problem/problem";
import {
  findTentsPoolEntry,
  findTentsPoolEntryByProblemId,
  listTentsPoolEntries,
  type TentsPooledProblem,
  toTentsPooledProblem,
} from "@/games/tents/problem/problem-pool";

/** 問題集の問題はレベルを決めてあるので、プレイ時には解探索をしない。 */
export function selectTentsProblemForDifficulty(
  difficulty: TentsDifficulty,
  seed: ProblemSeed,
): TentsPooledProblem {
  const entry = selectProblemPoolEntry(
    listTentsPoolEntries(difficulty),
    seed,
    `level ${difficulty} Tents`,
  );
  return toTentsPooledProblem(entry);
}

export function restoreTentsProblem(
  identity: TentsRecordedProblemIdentity,
): TentsPooledProblem | null {
  const entry = isCurrentTentsProblemIdentity(identity)
    ? findTentsPoolEntry(identity)
    : null;
  return entry ? toTentsPooledProblem(entry) : null;
}

export function selectTentsProblemById(
  difficulty: TentsDifficulty,
  problemId: string,
): TentsPooledProblem | null {
  const entry = findTentsPoolEntryByProblemId(difficulty, problemId);
  return entry ? toTentsPooledProblem(entry) : null;
}

export function canSelectTentsProblemById(
  difficulty: TentsDifficulty,
  problemId: string,
): boolean {
  return findTentsPoolEntryByProblemId(difficulty, problemId) !== null;
}
