import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";
import type { ReflectionDifficulty } from "@/games/reflection/difficulty";
import {
  isCurrentReflectionProblemIdentity,
  type ReflectionRecordedProblemIdentity,
} from "@/games/reflection/problem/problem";
import {
  findReflectionPooledProblem,
  findReflectionPooledProblemByProblemId,
  hasReflectionPoolProblemId,
  listReflectionPoolEntries,
  type ReflectionPooledProblem,
  toReflectionPooledProblem,
} from "@/games/reflection/problem/problem-pool";

export function selectReflectionProblemForDifficulty(
  difficulty: ReflectionDifficulty,
  seed: ProblemSeed,
): ReflectionPooledProblem {
  const entryIndex = selectProblemPoolEntry(
    [...listReflectionPoolEntries(difficulty).keys()],
    seed,
    `level ${difficulty} Reflection`,
  );
  return toReflectionPooledProblem(difficulty, entryIndex);
}

export function restoreReflectionProblem(
  identity: ReflectionRecordedProblemIdentity,
): ReflectionPooledProblem | null {
  return isCurrentReflectionProblemIdentity(identity)
    ? findReflectionPooledProblem(identity)
    : null;
}

export function selectReflectionProblemById(
  difficulty: ReflectionDifficulty,
  problemId: string,
): ReflectionPooledProblem | null {
  return findReflectionPooledProblemByProblemId(difficulty, problemId);
}

export function canSelectReflectionProblemById(
  difficulty: ReflectionDifficulty,
  problemId: string,
): boolean {
  return hasReflectionPoolProblemId(difficulty, problemId);
}
