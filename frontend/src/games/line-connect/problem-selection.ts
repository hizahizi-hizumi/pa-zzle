import type { LineConnectDifficulty } from "@/games/line-connect/difficulty";
import {
  isCurrentLineConnectProblemIdentity,
  type LineConnectRecordedProblemIdentity,
} from "@/games/line-connect/problem/problem";
import {
  findLineConnectPoolEntry,
  findLineConnectPoolEntryByProblemId,
  type LineConnectPooledProblem,
  listLineConnectPoolEntries,
  toLineConnectPooledProblem,
} from "@/games/line-connect/problem/problem-pool";
import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";

export function selectLineConnectProblemForDifficulty(
  difficulty: LineConnectDifficulty,
  seed: ProblemSeed,
): LineConnectPooledProblem {
  const entry = selectProblemPoolEntry(
    listLineConnectPoolEntries(difficulty),
    seed,
    `level ${difficulty} Line Connect`,
  );
  return toLineConnectPooledProblem(entry);
}

export function restoreLineConnectProblem(
  identity: LineConnectRecordedProblemIdentity,
): LineConnectPooledProblem | null {
  const entry = isCurrentLineConnectProblemIdentity(identity)
    ? findLineConnectPoolEntry(identity)
    : null;
  return entry ? toLineConnectPooledProblem(entry) : null;
}

export function selectLineConnectProblemById(
  difficulty: LineConnectDifficulty,
  problemId: string,
): LineConnectPooledProblem | null {
  const entry = findLineConnectPoolEntryByProblemId(difficulty, problemId);
  return entry ? toLineConnectPooledProblem(entry) : null;
}

export function canSelectLineConnectProblemById(
  difficulty: LineConnectDifficulty,
  problemId: string,
): boolean {
  return findLineConnectPoolEntryByProblemId(difficulty, problemId) !== null;
}
