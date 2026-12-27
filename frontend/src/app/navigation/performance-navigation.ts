import type { NavigateFunction } from "react-router";
import { openedFromScreenState } from "@/app/navigation/previous-screen";
import type { DifficultyLevel } from "@/games/difficulty";

export function openGamePerformance(
  navigate: NavigateFunction,
  gameId: string,
  difficulty: DifficultyLevel,
): void {
  navigate(`/puzzles/${gameId}/performance?level=${difficulty}`, {
    state: openedFromScreenState,
  });
}
