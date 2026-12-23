import type { NurikabeDifficulty } from "@/games/nurikabe/difficulty";
import {
  isCurrentNurikabeProblemIdentity,
  type NurikabeRecordedProblemIdentity,
} from "@/games/nurikabe/problem/problem";
import {
  findNurikabePoolEntry,
  findNurikabePoolEntryByProblemId,
  listNurikabePoolEntries,
  type NurikabePooledProblem,
  toNurikabePooledProblem,
} from "@/games/nurikabe/problem/problem-pool";
import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";

export function selectNurikabeProblemForDifficulty(
  difficulty: NurikabeDifficulty,
  seed: ProblemSeed,
): NurikabePooledProblem {
  const entry = selectProblemPoolEntry(
    listNurikabePoolEntries(difficulty),
    seed,
    `level ${difficulty} Nurikabe`,
  );
  return toNurikabePooledProblem(entry);
}

export function restoreNurikabeProblem(
  identity: NurikabeRecordedProblemIdentity,
): NurikabePooledProblem | null {
  const entry = isCurrentNurikabeProblemIdentity(identity)
    ? findNurikabePoolEntry(identity)
    : null;
  return entry ? toNurikabePooledProblem(entry) : null;
}

export function selectNurikabeProblemById(
  difficulty: NurikabeDifficulty,
  problemId: string,
): NurikabePooledProblem | null {
  const entry = findNurikabePoolEntryByProblemId(difficulty, problemId);
  return entry ? toNurikabePooledProblem(entry) : null;
}

export function canSelectNurikabeProblemById(
  difficulty: NurikabeDifficulty,
  problemId: string,
): boolean {
  return findNurikabePoolEntryByProblemId(difficulty, problemId) !== null;
}
