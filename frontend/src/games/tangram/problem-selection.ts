import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import type { TangramDifficulty } from "@/games/tangram/difficulty";
import type { TangramProblemIdentity } from "@/games/tangram/problem/problem";
import {
  findTangramPoolEntryByProblemId,
  type TangramPooledProblem,
  toTangramPooledProblem,
} from "@/games/tangram/problem/problem-pool";

export function selectTangramProblemById(
  difficulty: TangramDifficulty,
  problemId: string,
): TangramPooledProblem | null {
  const entry = findTangramPoolEntryByProblemId(difficulty, problemId);
  return entry ? toTangramPooledProblem(entry) : null;
}

export function restoreTangramProblem(
  identity: TangramProblemIdentity,
): TangramPooledProblem | null {
  const problemId = createProblemId(identity);
  for (const { id } of difficultyLevels) {
    const selected = selectTangramProblemById(id, problemId);
    if (selected !== null) {
      return selected;
    }
  }
  return null;
}

export function canSelectTangramProblemById(
  difficulty: TangramDifficulty,
  problemId: string,
): boolean {
  return findTangramPoolEntryByProblemId(difficulty, problemId) !== null;
}
