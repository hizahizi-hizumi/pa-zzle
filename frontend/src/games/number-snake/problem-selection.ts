import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import type { NumberSnakeDifficulty } from "@/games/number-snake/difficulty";
import {
  isCurrentNumberSnakeProblemIdentity,
  type NumberSnakeRecordedProblemIdentity,
} from "@/games/number-snake/problem/problem";
import {
  findNumberSnakePoolEntryByProblemId,
  listNumberSnakePoolEntries,
  type NumberSnakePooledProblem,
  toNumberSnakePooledProblem,
} from "@/games/number-snake/problem/problem-pool";
import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";

export function selectNumberSnakeProblemForDifficulty(
  difficulty: NumberSnakeDifficulty,
  seed: ProblemSeed,
): NumberSnakePooledProblem {
  const entry = selectProblemPoolEntry(
    listNumberSnakePoolEntries(difficulty),
    seed,
    `level ${difficulty} Number Snake`,
  );
  return toNumberSnakePooledProblem(entry, difficulty);
}

export function selectNumberSnakeProblemById(
  difficulty: NumberSnakeDifficulty,
  problemId: string,
): NumberSnakePooledProblem | null {
  const entry = findNumberSnakePoolEntryByProblemId(difficulty, problemId);
  return entry ? toNumberSnakePooledProblem(entry, difficulty) : null;
}

export function canSelectNumberSnakeProblemById(
  difficulty: NumberSnakeDifficulty,
  problemId: string,
): boolean {
  return findNumberSnakePoolEntryByProblemId(difficulty, problemId) !== null;
}

export function restoreNumberSnakeProblem(
  identity: NumberSnakeRecordedProblemIdentity,
): NumberSnakePooledProblem | null {
  if (!isCurrentNumberSnakeProblemIdentity(identity)) {
    return null;
  }
  const problemId = createProblemId(identity);
  for (const { id } of difficultyLevels) {
    const problem = selectNumberSnakeProblemById(id, problemId);
    if (problem) {
      return problem;
    }
  }
  return null;
}
