import type { IceFloorMazeDifficulty } from "@/games/ice-floor-maze/difficulty";
import {
  findIceFloorMazePoolEntryByProblemId,
  type IceFloorMazePooledProblem,
  restoreIceFloorMazePoolEntry,
} from "@/games/ice-floor-maze/problem/problem-pool";

export function selectIceFloorMazeProblemById(
  difficulty: IceFloorMazeDifficulty,
  problemId: string,
): IceFloorMazePooledProblem | null {
  const entry = findIceFloorMazePoolEntryByProblemId(difficulty, problemId);
  return entry ? restoreIceFloorMazePoolEntry(entry) : null;
}

export function canSelectIceFloorMazeProblemById(
  difficulty: IceFloorMazeDifficulty,
  problemId: string,
): boolean {
  return findIceFloorMazePoolEntryByProblemId(difficulty, problemId) !== null;
}
