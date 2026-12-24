import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import {
  isCurrentKotobaAteProblemIdentity,
  type KotobaAteRecordedProblemIdentity,
} from "@/games/kotoba-ate/problem/problem";
import {
  findKotobaAtePoolEntry,
  findKotobaAtePoolEntryByProblemId,
  type KotobaAtePooledProblem,
  listKotobaAtePoolEntries,
  toKotobaAtePooledProblem,
} from "@/games/kotoba-ate/problem/problem-pool";
import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";

export function selectKotobaAteProblemForDifficulty(
  difficulty: KotobaAteDifficulty,
  seed: ProblemSeed,
): KotobaAtePooledProblem {
  return toKotobaAtePooledProblem(
    selectProblemPoolEntry(
      listKotobaAtePoolEntries(difficulty),
      seed,
      `level ${difficulty} Kotoba-ate`,
    ),
  );
}

export function restoreKotobaAteProblem(
  identity: KotobaAteRecordedProblemIdentity,
): KotobaAtePooledProblem | null {
  const entry = isCurrentKotobaAteProblemIdentity(identity)
    ? findKotobaAtePoolEntry(identity)
    : null;
  return entry ? toKotobaAtePooledProblem(entry) : null;
}

export function selectKotobaAteProblemById(
  difficulty: KotobaAteDifficulty,
  problemId: string,
): KotobaAtePooledProblem | null {
  const entry = findKotobaAtePoolEntryByProblemId(difficulty, problemId);
  return entry ? toKotobaAtePooledProblem(entry) : null;
}

export function canSelectKotobaAteProblemById(
  difficulty: KotobaAteDifficulty,
  problemId: string,
): boolean {
  return findKotobaAtePoolEntryByProblemId(difficulty, problemId) !== null;
}
