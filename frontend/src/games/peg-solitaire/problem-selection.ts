import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import type { PegSolitaireDifficulty } from "@/games/peg-solitaire/difficulty";
import type { PegSolitaireProblemIdentity } from "@/games/peg-solitaire/problem/problem";
import {
  findPegSolitairePoolEntryByProblemId,
  type PegSolitairePooledProblem,
  toPegSolitairePooledProblem,
} from "@/games/peg-solitaire/problem/problem-pool";

export function selectPegSolitaireProblemById(
  difficulty: PegSolitaireDifficulty,
  problemId: string,
): PegSolitairePooledProblem | null {
  const entry = findPegSolitairePoolEntryByProblemId(difficulty, problemId);
  return entry ? toPegSolitairePooledProblem(entry) : null;
}

export function restorePegSolitaireProblem(
  identity: PegSolitaireProblemIdentity,
): PegSolitairePooledProblem | null {
  const problemId = createProblemId(identity);
  for (const { id } of difficultyLevels) {
    const selected = selectPegSolitaireProblemById(id, problemId);
    if (selected !== null) {
      return selected;
    }
  }
  return null;
}

export function canSelectPegSolitaireProblemById(
  difficulty: PegSolitaireDifficulty,
  problemId: string,
): boolean {
  return findPegSolitairePoolEntryByProblemId(difficulty, problemId) !== null;
}
