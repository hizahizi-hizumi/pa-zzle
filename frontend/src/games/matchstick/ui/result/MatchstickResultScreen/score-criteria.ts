import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { MatchstickResult } from "@/games/matchstick/play/use-matchstick-play";
import {
  MATCHSTICK_MISSED_PLACEMENT_PENALTY,
  MATCHSTICK_SCORE_MAXIMUMS,
  MATCHSTICK_SPEED_INITIAL_RECOGNITION_MS,
  MATCHSTICK_SPEED_PER_CALCULATION_MS,
  MATCHSTICK_SPEED_PER_MOVE_MS,
} from "@/games/matchstick/score";

const CALCULATION_LABEL = "確かめる式";

export function getMatchstickScoreCriteria({
  speedRule,
  workload,
}: MatchstickResult): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        MATCHSTICK_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: "ミス",
            unit: "回",
            points: MATCHSTICK_MISSED_PLACEMENT_PENALTY,
          },
        ],
        [
          `ミスは、${workload.moveLimit}本を動かし終えても正しい式にならなかった回数。${formatOperationName("restart")}の前のミスも数える。`,
        ],
      ),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: MATCHSTICK_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        formula: [
          {
            label: "式の把握",
            durationMs: MATCHSTICK_SPEED_INITIAL_RECOGNITION_MS,
          },
          {
            label: "動かす棒",
            count: workload.moveLimit,
            unit: "本",
            durationMsPerUnit: MATCHSTICK_SPEED_PER_MOVE_MS,
          },
          {
            label: CALCULATION_LABEL,
            count: workload.calculationCount,
            unit: "個",
            durationMsPerUnit: MATCHSTICK_SPEED_PER_CALCULATION_MS,
          },
        ],
        notes: [
          `${CALCULATION_LABEL}は、答えに当たるまでに計算で確かめる式の数の平均。`,
        ],
      }),
    ),
  ];
}
