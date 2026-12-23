import type { PearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import {
  isCurrentPearlLoopProblemIdentity,
  type PearlLoopRecordedProblemIdentity,
} from "@/games/pearl-loop/problem/problem";
import {
  findPearlLoopPoolEntry,
  findPearlLoopPoolEntryByProblemId,
  listPearlLoopPoolEntries,
  type PearlLoopPooledProblem,
  toPearlLoopPooledProblem,
} from "@/games/pearl-loop/problem/problem-pool";
import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";

/** 問題集の問題はレベルを決めてあるので、プレイ時には解探索をしない。 */
export function selectPearlLoopProblemForDifficulty(
  difficulty: PearlLoopDifficulty,
  seed: ProblemSeed,
): PearlLoopPooledProblem {
  const entry = selectProblemPoolEntry(
    listPearlLoopPoolEntries(difficulty),
    seed,
    `level ${difficulty} pearl loop`,
  );
  return toPearlLoopPooledProblem(entry);
}

export function restorePearlLoopProblem(
  identity: PearlLoopRecordedProblemIdentity,
): PearlLoopPooledProblem | null {
  const entry = isCurrentPearlLoopProblemIdentity(identity)
    ? findPearlLoopPoolEntry(identity)
    : null;
  return entry ? toPearlLoopPooledProblem(entry) : null;
}

export function selectPearlLoopProblemById(
  difficulty: PearlLoopDifficulty,
  problemId: string,
): PearlLoopPooledProblem | null {
  const entry = findPearlLoopPoolEntryByProblemId(difficulty, problemId);
  return entry ? toPearlLoopPooledProblem(entry) : null;
}

export function canSelectPearlLoopProblemById(
  difficulty: PearlLoopDifficulty,
  problemId: string,
): boolean {
  return findPearlLoopPoolEntryByProblemId(difficulty, problemId) !== null;
}
