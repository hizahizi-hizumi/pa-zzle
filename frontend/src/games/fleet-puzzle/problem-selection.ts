import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import {
  type FleetPuzzleRecordedProblemIdentity,
  isCurrentFleetPuzzleProblemIdentity,
} from "@/games/fleet-puzzle/problem/problem";
import {
  type FleetPuzzlePooledProblem,
  findFleetPuzzlePoolEntry,
  findFleetPuzzlePoolEntryByProblemId,
  listFleetPuzzlePoolEntries,
  toFleetPuzzlePooledProblem,
} from "@/games/fleet-puzzle/problem/problem-pool";
import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";

export function selectFleetPuzzleProblemForDifficulty(
  difficulty: FleetPuzzleDifficulty,
  seed: ProblemSeed,
): FleetPuzzlePooledProblem {
  return toFleetPuzzlePooledProblem(
    selectProblemPoolEntry(
      listFleetPuzzlePoolEntries(difficulty),
      seed,
      `level ${difficulty} Fleet Puzzle`,
    ),
  );
}

export function restoreFleetPuzzleProblem(
  identity: FleetPuzzleRecordedProblemIdentity,
): FleetPuzzlePooledProblem | null {
  const entry = isCurrentFleetPuzzleProblemIdentity(identity)
    ? findFleetPuzzlePoolEntry(identity)
    : null;
  return entry ? toFleetPuzzlePooledProblem(entry) : null;
}

export function selectFleetPuzzleProblemById(
  difficulty: FleetPuzzleDifficulty,
  problemId: string,
): FleetPuzzlePooledProblem | null {
  const entry = findFleetPuzzlePoolEntryByProblemId(difficulty, problemId);
  return entry ? toFleetPuzzlePooledProblem(entry) : null;
}

export function canSelectFleetPuzzleProblemById(
  difficulty: FleetPuzzleDifficulty,
  problemId: string,
): boolean {
  return findFleetPuzzlePoolEntryByProblemId(difficulty, problemId) !== null;
}
