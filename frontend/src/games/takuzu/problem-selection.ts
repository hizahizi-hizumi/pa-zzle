import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";
import type { TakuzuDifficulty } from "@/games/takuzu/difficulty";
import {
  isCurrentTakuzuProblemIdentity,
  type TakuzuRecordedProblemIdentity,
} from "@/games/takuzu/problem/problem";
import {
  findTakuzuPoolEntry,
  findTakuzuPoolEntryByProblemId,
  listTakuzuPoolEntries,
  type TakuzuPooledProblem,
  toTakuzuPooledProblem,
} from "@/games/takuzu/problem/problem-pool";

export function selectTakuzuProblemForDifficulty(
  difficulty: TakuzuDifficulty,
  seed: ProblemSeed,
): TakuzuPooledProblem {
  const entry = selectProblemPoolEntry(
    listTakuzuPoolEntries(difficulty),
    seed,
    `level ${difficulty} Takuzu`,
  );
  return toTakuzuPooledProblem(entry);
}

export function restoreTakuzuProblem(
  identity: TakuzuRecordedProblemIdentity,
): TakuzuPooledProblem | null {
  const entry = isCurrentTakuzuProblemIdentity(identity)
    ? findTakuzuPoolEntry(identity)
    : null;
  return entry ? toTakuzuPooledProblem(entry) : null;
}

export function selectTakuzuProblemById(
  difficulty: TakuzuDifficulty,
  problemId: string,
): TakuzuPooledProblem | null {
  const entry = findTakuzuPoolEntryByProblemId(difficulty, problemId);
  return entry ? toTakuzuPooledProblem(entry) : null;
}

export function canSelectTakuzuProblemById(
  difficulty: TakuzuDifficulty,
  problemId: string,
): boolean {
  return findTakuzuPoolEntryByProblemId(difficulty, problemId) !== null;
}
