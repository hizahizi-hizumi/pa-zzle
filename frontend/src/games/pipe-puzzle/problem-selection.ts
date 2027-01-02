import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import type { PipePuzzleDifficulty } from "@/games/pipe-puzzle/difficulty";
import type { PipePuzzleProblemIdentity } from "@/games/pipe-puzzle/problem/problem";
import {
  findPipePuzzlePoolEntryByProblemId,
  type PipePuzzlePooledProblem,
  toPipePuzzlePooledProblem,
} from "@/games/pipe-puzzle/problem/problem-pool";

export function selectPipePuzzleProblemById(
  difficulty: PipePuzzleDifficulty,
  problemId: string,
): PipePuzzlePooledProblem | null {
  const entry = findPipePuzzlePoolEntryByProblemId(difficulty, problemId);
  return entry ? toPipePuzzlePooledProblem(entry, difficulty) : null;
}

export function restorePipePuzzleProblem(
  identity: PipePuzzleProblemIdentity,
): PipePuzzlePooledProblem | null {
  const problemId = createProblemId(identity);
  for (const { id } of difficultyLevels) {
    const selected = selectPipePuzzleProblemById(id, problemId);
    if (selected !== null) {
      return selected;
    }
  }
  return null;
}

export function canSelectPipePuzzleProblemById(
  difficulty: PipePuzzleDifficulty,
  problemId: string,
): boolean {
  return findPipePuzzlePoolEntryByProblemId(difficulty, problemId) !== null;
}
