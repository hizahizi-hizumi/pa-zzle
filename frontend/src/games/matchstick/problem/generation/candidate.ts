import type { MatchstickDifficulty } from "@/games/matchstick/difficulty";
import type { MatchstickDifficultyFeatures } from "@/games/matchstick/problem/difficulty-analysis";

export type MatchstickCandidate = {
  startEquation: string;
  answerEquation: string;
  difficulty: MatchstickDifficulty;
  features: MatchstickDifficultyFeatures;
  /** 計算する式の数え方を変えても、同じレベルになるか。 */
  steady: boolean;
};
