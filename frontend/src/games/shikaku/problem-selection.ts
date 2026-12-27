import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";
import type { ShikakuDifficulty } from "@/games/shikaku/difficulty";
import {
  isCurrentShikakuProblemIdentity,
  type ShikakuRecordedProblemIdentity,
} from "@/games/shikaku/problem/problem";
import {
  findShikakuPoolEntry,
  findShikakuPoolEntryByProblemId,
  listShikakuPoolEntries,
  type ShikakuPooledProblem,
  toShikakuPooledProblem,
} from "@/games/shikaku/problem/problem-pool";

export function selectShikakuProblemForDifficulty(
  difficulty: ShikakuDifficulty,
  seed: ProblemSeed,
): ShikakuPooledProblem {
  const entry = selectProblemPoolEntry(
    listShikakuPoolEntries(difficulty),
    seed,
    `level ${difficulty} Shikaku`,
  );
  return toShikakuPooledProblem(entry);
}

export function restoreShikakuProblem(
  identity: ShikakuRecordedProblemIdentity,
): ShikakuPooledProblem | null {
  const entry = isCurrentShikakuProblemIdentity(identity)
    ? findShikakuPoolEntry(identity)
    : null;
  return entry ? toShikakuPooledProblem(entry) : null;
}

export function selectShikakuProblemById(
  difficulty: ShikakuDifficulty,
  problemId: string,
): ShikakuPooledProblem | null {
  const entry = findShikakuPoolEntryByProblemId(difficulty, problemId);
  return entry ? toShikakuPooledProblem(entry) : null;
}

export function canSelectShikakuProblemById(
  difficulty: ShikakuDifficulty,
  problemId: string,
): boolean {
  return findShikakuPoolEntryByProblemId(difficulty, problemId) !== null;
}
