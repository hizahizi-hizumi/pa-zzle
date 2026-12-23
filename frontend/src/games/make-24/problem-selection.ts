import type { Make24Difficulty } from "@/games/make-24/difficulty";
import {
  isCurrentMake24ProblemIdentity,
  type Make24IdentifiedProblem,
  type Make24RecordedProblemIdentity,
} from "@/games/make-24/problem/problem";
import {
  findMake24PoolEntry,
  findMake24PoolEntryByProblemId,
  listMake24PoolEntries,
  toMake24PooledProblem,
} from "@/games/make-24/problem/problem-pool";
import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";

export function selectMake24ProblemForDifficulty(
  difficulty: Make24Difficulty,
  seed: ProblemSeed,
): Make24IdentifiedProblem {
  const entry = selectProblemPoolEntry(
    listMake24PoolEntries(difficulty),
    seed,
    `level ${difficulty} Make 24`,
  );
  return toMake24PooledProblem(entry);
}

export function restoreMake24Problem(
  identity: Make24RecordedProblemIdentity,
): Make24IdentifiedProblem | null {
  const entry = isCurrentMake24ProblemIdentity(identity)
    ? findMake24PoolEntry(identity)
    : null;
  return entry ? toMake24PooledProblem(entry) : null;
}

export function selectMake24ProblemById(
  difficulty: Make24Difficulty,
  problemId: string,
): Make24IdentifiedProblem | null {
  const entry = findMake24PoolEntryByProblemId(difficulty, problemId);
  return entry ? toMake24PooledProblem(entry) : null;
}

export function canSelectMake24ProblemById(
  difficulty: Make24Difficulty,
  problemId: string,
): boolean {
  return findMake24PoolEntryByProblemId(difficulty, problemId) !== null;
}
