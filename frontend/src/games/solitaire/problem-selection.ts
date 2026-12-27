import type { SolitaireDifficulty } from "@/games/solitaire/difficulty";
import {
  findSolitairePoolEntryByProblemId,
  restoreSolitairePoolEntry,
  type SolitairePooledProblem,
} from "@/games/solitaire/problem/problem-pool";

/** 問題集の項目は候補番号で、そこから配り直せるので、プレイ時には難易度分析を走らせない。 */
export function selectSolitaireProblemById(
  difficulty: SolitaireDifficulty,
  problemId: string,
): SolitairePooledProblem | null {
  const entry = findSolitairePoolEntryByProblemId(difficulty, problemId);
  return entry ? restoreSolitairePoolEntry(entry) : null;
}

export function canSelectSolitaireProblemById(
  difficulty: SolitaireDifficulty,
  problemId: string,
): boolean {
  return findSolitairePoolEntryByProblemId(difficulty, problemId) !== null;
}
