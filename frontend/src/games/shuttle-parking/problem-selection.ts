import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";
import type { ShuttleParkingDifficulty } from "@/games/shuttle-parking/difficulty";
import type { ShuttleParkingIdentifiedProblem } from "@/games/shuttle-parking/problem/problem";
import {
  findShuttleParkingPoolEntryByProblemId,
  listShuttleParkingPoolEntries,
  restoreShuttleParkingSeed,
} from "@/games/shuttle-parking/problem/problem-pool";

export function selectShuttleParkingProblemForDifficulty(
  difficulty: ShuttleParkingDifficulty,
  seed: ProblemSeed,
): ShuttleParkingIdentifiedProblem {
  const entry = selectProblemPoolEntry(
    listShuttleParkingPoolEntries(difficulty),
    seed,
    `level ${difficulty} shuttle parking`,
  );
  return restoreShuttleParkingSeed(entry);
}

export function selectShuttleParkingProblemById(
  difficulty: ShuttleParkingDifficulty,
  problemId: string,
): ShuttleParkingIdentifiedProblem | null {
  const entry = findShuttleParkingPoolEntryByProblemId(difficulty, problemId);
  return entry ? restoreShuttleParkingSeed(entry) : null;
}

export function canSelectShuttleParkingProblemById(
  difficulty: ShuttleParkingDifficulty,
  problemId: string,
): boolean {
  return findShuttleParkingPoolEntryByProblemId(difficulty, problemId) !== null;
}
