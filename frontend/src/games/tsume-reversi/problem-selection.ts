import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import type { TsumeReversiDifficulty } from "@/games/tsume-reversi/difficulty";
import type { TsumeReversiProblemIdentity } from "@/games/tsume-reversi/problem/problem";
import {
  findTsumeReversiPoolEntryByProblemId,
  type TsumeReversiPooledProblem,
  toTsumeReversiPooledProblem,
} from "@/games/tsume-reversi/problem/problem-pool";

export function selectTsumeReversiProblemById(
  difficulty: TsumeReversiDifficulty,
  problemId: string,
): TsumeReversiPooledProblem | null {
  const entry = findTsumeReversiPoolEntryByProblemId(difficulty, problemId);
  return entry ? toTsumeReversiPooledProblem(entry) : null;
}

export function restoreTsumeReversiProblem(
  identity: TsumeReversiProblemIdentity,
): TsumeReversiPooledProblem | null {
  const problemId = createProblemId(identity);
  for (const { id } of difficultyLevels) {
    const selected = selectTsumeReversiProblemById(id, problemId);
    if (selected !== null) {
      return selected;
    }
  }
  return null;
}

export function canSelectTsumeReversiProblemById(
  difficulty: TsumeReversiDifficulty,
  problemId: string,
): boolean {
  return findTsumeReversiPoolEntryByProblemId(difficulty, problemId) !== null;
}
