import type { BridgesDifficulty } from "@/games/bridges/difficulty";
import {
  type BridgesRecordedProblemIdentity,
  isCurrentBridgesProblemIdentity,
} from "@/games/bridges/problem/problem";
import {
  type BridgesPooledProblem,
  findBridgesPoolEntry,
  findBridgesPoolEntryByProblemId,
  listBridgesPoolEntries,
  toBridgesPooledProblem,
} from "@/games/bridges/problem/problem-pool";
import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";

export function selectBridgesProblemForDifficulty(
  difficulty: BridgesDifficulty,
  seed: ProblemSeed,
): BridgesPooledProblem {
  const entry = selectProblemPoolEntry(
    listBridgesPoolEntries(difficulty),
    seed,
    `level ${difficulty} Bridges`,
  );
  return toBridgesPooledProblem(entry);
}

export function restoreBridgesProblem(
  identity: BridgesRecordedProblemIdentity,
): BridgesPooledProblem | null {
  const entry = isCurrentBridgesProblemIdentity(identity)
    ? findBridgesPoolEntry(identity)
    : null;
  return entry ? toBridgesPooledProblem(entry) : null;
}

export function selectBridgesProblemById(
  difficulty: BridgesDifficulty,
  problemId: string,
): BridgesPooledProblem | null {
  const entry = findBridgesPoolEntryByProblemId(difficulty, problemId);
  return entry ? toBridgesPooledProblem(entry) : null;
}

export function canSelectBridgesProblemById(
  difficulty: BridgesDifficulty,
  problemId: string,
): boolean {
  return findBridgesPoolEntryByProblemId(difficulty, problemId) !== null;
}
