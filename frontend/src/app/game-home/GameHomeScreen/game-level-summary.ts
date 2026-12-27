import type { ZukanProblemStatus } from "@/features/zukan/zukan-collection";
import type { DifficultyLevel } from "@/games/difficulty";

export type GameLevelSummary = {
  difficulty: DifficultyLevel;
  problemCount: number;
  shownSolvedCount: number;
  shownStatuses: readonly ZukanProblemStatus[];
  hasUnseenChanges: boolean;
};
