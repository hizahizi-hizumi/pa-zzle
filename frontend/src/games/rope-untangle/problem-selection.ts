import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import type { RopeUntangleDifficulty } from "@/games/rope-untangle/difficulty";
import type { RopeUntangleProblemIdentity } from "@/games/rope-untangle/problem/problem";
import {
  findRopeUntanglePoolEntryByProblemId,
  type RopeUntanglePooledProblem,
  toRopeUntanglePooledProblem,
} from "@/games/rope-untangle/problem/problem-pool";

export function selectRopeUntangleProblemById(
  difficulty: RopeUntangleDifficulty,
  problemId: string,
): RopeUntanglePooledProblem | null {
  const entry = findRopeUntanglePoolEntryByProblemId(difficulty, problemId);
  return entry ? toRopeUntanglePooledProblem(entry) : null;
}

export function restoreRopeUntangleProblem(
  identity: RopeUntangleProblemIdentity,
): RopeUntanglePooledProblem | null {
  const problemId = createProblemId(identity);
  for (const { id } of difficultyLevels) {
    const selected = selectRopeUntangleProblemById(id, problemId);
    if (selected !== null) {
      return selected;
    }
  }
  return null;
}

export function canSelectRopeUntangleProblemById(
  difficulty: RopeUntangleDifficulty,
  problemId: string,
): boolean {
  return findRopeUntanglePoolEntryByProblemId(difficulty, problemId) !== null;
}
