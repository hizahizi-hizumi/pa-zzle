import type { WaterSortDifficulty } from "@/games/water-sort/difficulty";
import { restoreWaterSortProblemWithOptimalMoveCount } from "@/games/water-sort/problem/generator";
import {
  decodeWaterSortPoolEntry,
  findWaterSortPoolEntryByProblemId,
  type WaterSortPooledProblem,
  type WaterSortProblemPoolEntry,
} from "@/games/water-sort/problem/problem-pool";

function restorePoolEntry(
  entry: WaterSortProblemPoolEntry,
): WaterSortPooledProblem {
  const { identity, optimalMoveCount } = decodeWaterSortPoolEntry(entry);
  return restoreWaterSortProblemWithOptimalMoveCount(
    identity,
    optimalMoveCount,
  );
}

export function selectWaterSortProblemById(
  difficulty: WaterSortDifficulty,
  problemId: string,
): WaterSortPooledProblem | null {
  const entry = findWaterSortPoolEntryByProblemId(difficulty, problemId);
  return entry ? restorePoolEntry(entry) : null;
}

export function canSelectWaterSortProblemById(
  difficulty: WaterSortDifficulty,
  problemId: string,
): boolean {
  return findWaterSortPoolEntryByProblemId(difficulty, problemId) !== null;
}
