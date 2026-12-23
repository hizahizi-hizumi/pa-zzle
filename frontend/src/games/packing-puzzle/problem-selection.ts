import type { PackingPuzzleDifficulty } from "@/games/packing-puzzle/difficulty";
import {
  isCurrentPackingPuzzleProblemIdentity,
  type PackingPuzzleRecordedProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";
import {
  findPackingPuzzlePoolEntry,
  findPackingPuzzlePoolEntryByProblemId,
  listPackingPuzzlePoolEntries,
  type PackingPuzzlePooledProblem,
  toPackingPuzzlePooledProblem,
} from "@/games/packing-puzzle/problem/problem-pool";
import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";

export function selectPackingPuzzleProblemForDifficulty(
  difficulty: PackingPuzzleDifficulty,
  seed: ProblemSeed,
): PackingPuzzlePooledProblem {
  const entry = selectProblemPoolEntry(
    listPackingPuzzlePoolEntries(difficulty),
    seed,
    `level ${difficulty} packing puzzle`,
  );
  return toPackingPuzzlePooledProblem(entry);
}

export function restorePackingPuzzleProblem(
  identity: PackingPuzzleRecordedProblemIdentity,
): PackingPuzzlePooledProblem | null {
  const entry = isCurrentPackingPuzzleProblemIdentity(identity)
    ? findPackingPuzzlePoolEntry(identity)
    : null;
  return entry ? toPackingPuzzlePooledProblem(entry) : null;
}

export function selectPackingPuzzleProblemById(
  difficulty: PackingPuzzleDifficulty,
  problemId: string,
): PackingPuzzlePooledProblem | null {
  const entry = findPackingPuzzlePoolEntryByProblemId(difficulty, problemId);
  return entry ? toPackingPuzzlePooledProblem(entry) : null;
}

export function canSelectPackingPuzzleProblemById(
  difficulty: PackingPuzzleDifficulty,
  problemId: string,
): boolean {
  return findPackingPuzzlePoolEntryByProblemId(difficulty, problemId) !== null;
}
