import type { HakoiriMusumeDifficulty } from "@/games/hakoiri-musume/difficulty";
import {
  findHakoiriMusumePoolEntryByProblemId,
  type HakoiriMusumePooledProblem,
  restoreHakoiriMusumePoolEntry,
} from "@/games/hakoiri-musume/problem/problem-pool";

/** 問題集は盤面そのものと最短手数を持つので、プレイ時には生成も解く処理も走らせない。 */
export function selectHakoiriMusumeProblemById(
  difficulty: HakoiriMusumeDifficulty,
  problemId: string,
): HakoiriMusumePooledProblem | null {
  const entry = findHakoiriMusumePoolEntryByProblemId(difficulty, problemId);
  return entry ? restoreHakoiriMusumePoolEntry(entry) : null;
}

export function canSelectHakoiriMusumeProblemById(
  difficulty: HakoiriMusumeDifficulty,
  problemId: string,
): boolean {
  return findHakoiriMusumePoolEntryByProblemId(difficulty, problemId) !== null;
}
