import type { NanpureDifficulty } from "@/games/nanpure/difficulty";
import {
  isCurrentNanpureProblemIdentity,
  type NanpureIdentifiedProblem,
  type NanpureRecordedProblemIdentity,
} from "@/games/nanpure/problem/problem";
import {
  findNanpurePoolEntry,
  findNanpurePoolEntryByProblemId,
  listNanpurePoolEntries,
  toNanpurePooledProblem,
} from "@/games/nanpure/problem/problem-pool";
import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";

export function selectNanpureProblemForDifficulty(
  difficulty: NanpureDifficulty,
  seed: ProblemSeed,
): NanpureIdentifiedProblem {
  const entry = selectProblemPoolEntry(
    listNanpurePoolEntries(difficulty),
    seed,
    `level ${difficulty} Nanpure`,
  );
  return toNanpurePooledProblem(entry);
}

export function restoreNanpureProblem(
  identity: NanpureRecordedProblemIdentity,
): NanpureIdentifiedProblem | null {
  const entry = isCurrentNanpureProblemIdentity(identity)
    ? findNanpurePoolEntry(identity)
    : null;
  return entry ? toNanpurePooledProblem(entry) : null;
}

export function selectNanpureProblemById(
  difficulty: NanpureDifficulty,
  problemId: string,
): NanpureIdentifiedProblem | null {
  const entry = findNanpurePoolEntryByProblemId(difficulty, problemId);
  return entry ? toNanpurePooledProblem(entry) : null;
}

export function canSelectNanpureProblemById(
  difficulty: NanpureDifficulty,
  problemId: string,
): boolean {
  return findNanpurePoolEntryByProblemId(difficulty, problemId) !== null;
}
