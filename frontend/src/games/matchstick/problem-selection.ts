import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import type { MatchstickDifficulty } from "@/games/matchstick/difficulty";
import type { MatchstickProblemIdentity } from "@/games/matchstick/problem/problem";
import {
  findMatchstickPoolEntryByProblemId,
  type MatchstickPooledProblem,
  toMatchstickPooledProblem,
} from "@/games/matchstick/problem/problem-pool";

export function selectMatchstickProblemById(
  difficulty: MatchstickDifficulty,
  problemId: string,
): MatchstickPooledProblem | null {
  const entry = findMatchstickPoolEntryByProblemId(difficulty, problemId);
  return entry ? toMatchstickPooledProblem(entry) : null;
}

export function restoreMatchstickProblem(
  identity: MatchstickProblemIdentity,
): MatchstickPooledProblem | null {
  const problemId = createProblemId(identity);
  for (const { id } of difficultyLevels) {
    const selected = selectMatchstickProblemById(id, problemId);
    if (selected !== null) {
      return selected;
    }
  }
  return null;
}

export function canSelectMatchstickProblemById(
  difficulty: MatchstickDifficulty,
  problemId: string,
): boolean {
  return findMatchstickPoolEntryByProblemId(difficulty, problemId) !== null;
}
