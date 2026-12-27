import type { SlidePuzzleDifficulty } from "@/games/slide-puzzle/difficulty";
import { restoreSlidePuzzleProblem } from "@/games/slide-puzzle/problem/generator";
import type { SlidePuzzleProblemIdentity } from "@/games/slide-puzzle/problem/problem";
import {
  decodeSlidePuzzlePoolEntry,
  findSlidePuzzlePoolEntryByProblemId,
  findSlidePuzzlePooledOptimalMoveCount,
  type SlidePuzzlePooledProblem,
  type SlidePuzzleProblemPoolEntry,
} from "@/games/slide-puzzle/problem/problem-pool";

function restorePoolEntry(
  entry: SlidePuzzleProblemPoolEntry,
): SlidePuzzlePooledProblem {
  const { identity, optimalMoveCount } = decodeSlidePuzzlePoolEntry(entry);
  return { ...restoreSlidePuzzleProblem(identity), optimalMoveCount };
}

export function selectSlidePuzzleProblemById(
  difficulty: SlidePuzzleDifficulty,
  problemId: string,
): SlidePuzzlePooledProblem | null {
  const entry = findSlidePuzzlePoolEntryByProblemId(difficulty, problemId);
  return entry ? restorePoolEntry(entry) : null;
}

export function restoreSlidePuzzlePooledProblem(
  identity: SlidePuzzleProblemIdentity,
): SlidePuzzlePooledProblem | null {
  const optimalMoveCount = findSlidePuzzlePooledOptimalMoveCount(identity);
  return optimalMoveCount === null
    ? null
    : { ...restoreSlidePuzzleProblem(identity), optimalMoveCount };
}

export function canSelectSlidePuzzleProblemById(
  difficulty: SlidePuzzleDifficulty,
  problemId: string,
): boolean {
  return findSlidePuzzlePoolEntryByProblemId(difficulty, problemId) !== null;
}
