import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import type { NumberPyramidDifficulty } from "@/games/number-pyramid/difficulty";
import type { NumberPyramidProblemIdentity } from "@/games/number-pyramid/problem/problem";
import {
  findNumberPyramidPoolEntryByProblemId,
  type NumberPyramidPooledProblem,
  toNumberPyramidPooledProblem,
} from "@/games/number-pyramid/problem/problem-pool";

export function selectNumberPyramidProblemById(
  difficulty: NumberPyramidDifficulty,
  problemId: string,
): NumberPyramidPooledProblem | null {
  const entry = findNumberPyramidPoolEntryByProblemId(difficulty, problemId);
  return entry ? toNumberPyramidPooledProblem(entry) : null;
}

export function restoreNumberPyramidProblem(
  identity: NumberPyramidProblemIdentity,
): NumberPyramidPooledProblem | null {
  const problemId = createProblemId(identity);
  for (const { id } of difficultyLevels) {
    const selected = selectNumberPyramidProblemById(id, problemId);
    if (selected !== null) {
      return selected;
    }
  }
  return null;
}

export function canSelectNumberPyramidProblemById(
  difficulty: NumberPyramidDifficulty,
  problemId: string,
): boolean {
  return findNumberPyramidPoolEntryByProblemId(difficulty, problemId) !== null;
}
