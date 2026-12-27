import type { LoopPuzzleDifficulty } from "@/games/loop-puzzle/difficulty";
import {
  isCurrentLoopPuzzleProblemIdentity,
  type LoopPuzzleRecordedProblemIdentity,
} from "@/games/loop-puzzle/problem/problem";
import {
  findLoopPuzzlePoolEntry,
  findLoopPuzzlePoolEntryByProblemId,
  type LoopPuzzlePooledProblem,
  listLoopPuzzlePoolEntries,
  toLoopPuzzlePooledProblem,
} from "@/games/loop-puzzle/problem/problem-pool";
import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";

/** 問題集の問題はレベルを決めてあるので、プレイ時には解探索をしない。 */
export function selectLoopPuzzleProblemForDifficulty(
  difficulty: LoopPuzzleDifficulty,
  seed: ProblemSeed,
): LoopPuzzlePooledProblem {
  const entry = selectProblemPoolEntry(
    listLoopPuzzlePoolEntries(difficulty),
    seed,
    `level ${difficulty} loop puzzle`,
  );
  return toLoopPuzzlePooledProblem(entry);
}

export function restoreLoopPuzzleProblem(
  identity: LoopPuzzleRecordedProblemIdentity,
): LoopPuzzlePooledProblem | null {
  const entry = isCurrentLoopPuzzleProblemIdentity(identity)
    ? findLoopPuzzlePoolEntry(identity)
    : null;
  return entry ? toLoopPuzzlePooledProblem(entry) : null;
}

export function selectLoopPuzzleProblemById(
  difficulty: LoopPuzzleDifficulty,
  problemId: string,
): LoopPuzzlePooledProblem | null {
  const entry = findLoopPuzzlePoolEntryByProblemId(difficulty, problemId);
  return entry ? toLoopPuzzlePooledProblem(entry) : null;
}

export function canSelectLoopPuzzleProblemById(
  difficulty: LoopPuzzleDifficulty,
  problemId: string,
): boolean {
  return findLoopPuzzlePoolEntryByProblemId(difficulty, problemId) !== null;
}
