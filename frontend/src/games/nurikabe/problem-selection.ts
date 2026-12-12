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

/** 問題集の問題をそのまま遊ぶので、プレイ時には生成・解探索を走らせない。 */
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

/** 問題集に無い identity（生成器の版が今と違う記録など）は復元できないので `null` を返す。 */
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
