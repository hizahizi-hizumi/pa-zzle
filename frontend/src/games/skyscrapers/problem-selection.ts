import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";
import type { SkyscrapersDifficulty } from "@/games/skyscrapers/difficulty";
import {
  isCurrentSkyscrapersProblemIdentity,
  type SkyscrapersRecordedProblemIdentity,
} from "@/games/skyscrapers/problem/problem";
import {
  findSkyscrapersPoolEntry,
  findSkyscrapersPoolEntryByProblemId,
  listSkyscrapersPoolEntries,
  type SkyscrapersPooledProblem,
  toSkyscrapersPooledProblem,
} from "@/games/skyscrapers/problem/problem-pool";

/** 問題集の問題はレベルを決めてあるので、プレイ時には解探索をしない。 */
export function selectSkyscrapersProblemForDifficulty(
  difficulty: SkyscrapersDifficulty,
  seed: ProblemSeed,
): SkyscrapersPooledProblem {
  return toSkyscrapersPooledProblem(
    selectProblemPoolEntry(
      listSkyscrapersPoolEntries(difficulty),
      seed,
      `level ${difficulty} skyscrapers`,
    ),
  );
}

export function restoreSkyscrapersProblem(
  identity: SkyscrapersRecordedProblemIdentity,
): SkyscrapersPooledProblem | null {
  const entry = isCurrentSkyscrapersProblemIdentity(identity)
    ? findSkyscrapersPoolEntry(identity)
    : null;
  return entry ? toSkyscrapersPooledProblem(entry) : null;
}

export function selectSkyscrapersProblemById(
  difficulty: SkyscrapersDifficulty,
  problemId: string,
): SkyscrapersPooledProblem | null {
  const entry = findSkyscrapersPoolEntryByProblemId(difficulty, problemId);
  return entry ? toSkyscrapersPooledProblem(entry) : null;
}

export function canSelectSkyscrapersProblemById(
  difficulty: SkyscrapersDifficulty,
  problemId: string,
): boolean {
  return findSkyscrapersPoolEntryByProblemId(difficulty, problemId) !== null;
}
