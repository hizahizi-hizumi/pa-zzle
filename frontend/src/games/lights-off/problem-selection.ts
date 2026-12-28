import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import type { LightsOffProblemIdentity } from "@/games/lights-off/problem/problem";
import {
  findLightsOffPoolEntryByProblemId,
  type LightsOffPooledProblem,
  toLightsOffPooledProblem,
} from "@/games/lights-off/problem/problem-pool";

export function selectLightsOffProblemById(
  difficulty: LightsOffDifficulty,
  problemId: string,
): LightsOffPooledProblem | null {
  const entry = findLightsOffPoolEntryByProblemId(difficulty, problemId);
  return entry ? toLightsOffPooledProblem(entry) : null;
}

export function restoreLightsOffProblem(
  identity: LightsOffProblemIdentity,
): LightsOffPooledProblem | null {
  const problemId = createProblemId(identity);
  for (const { id } of difficultyLevels) {
    const selected = selectLightsOffProblemById(id, problemId);
    if (selected !== null) {
      return selected;
    }
  }
  return null;
}

export function canSelectLightsOffProblemById(
  difficulty: LightsOffDifficulty,
  problemId: string,
): boolean {
  return findLightsOffPoolEntryByProblemId(difficulty, problemId) !== null;
}
