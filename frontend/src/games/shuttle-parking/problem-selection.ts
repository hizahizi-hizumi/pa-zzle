import type { ShuttleParkingDifficulty } from "@/games/shuttle-parking/difficulty";
import type { ShuttleParkingIdentifiedProblem } from "@/games/shuttle-parking/problem/problem";
import {
  findShuttleParkingPoolEntryByProblemId,
  restoreShuttleParkingSeed,
} from "@/games/shuttle-parking/problem/problem-pool";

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
