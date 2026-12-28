import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { LightsOffResult } from "@/games/lights-off/play/use-lights-off-play";
import {
  LIGHTS_OFF_EXTRA_MARK_PENALTY,
  LIGHTS_OFF_REMOVED_MARK_PENALTY,
  LIGHTS_OFF_SCORE_MAXIMUMS,
  LIGHTS_OFF_SPEED_INITIAL_RECOGNITION_MS,
  LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS,
} from "@/games/lights-off/score";
import {
  LIGHTS_OFF_EXTRA_MARK_LABEL,
  LIGHTS_OFF_REMOVED_MARK_LABEL,
} from "@/games/lights-off/ui/score-vocabulary";

export function getLightsOffScoreCriteria(
  result: LightsOffResult,
): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        LIGHTS_OFF_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: LIGHTS_OFF_REMOVED_MARK_LABEL,
            unit: "個",
            points: LIGHTS_OFF_REMOVED_MARK_PENALTY,
          },
          {
            subject: LIGHTS_OFF_EXTRA_MARK_LABEL,
            unit: "個",
            points: LIGHTS_OFF_EXTRA_MARK_PENALTY,
          },
        ],
        [
          `${LIGHTS_OFF_REMOVED_MARK_LABEL}は、印を付けてほかのマスを押した後に消えた印の数。${formatOperationName("restart")}で消えた印も数える。付けた印をすぐ消せば数えない。`,
          `${LIGHTS_OFF_EXTRA_MARK_LABEL}は、消し終えた盤面の印が最少の${result.minimumPressCount}マスより多い分。`,
          `${formatOperationName("restart")}の回数そのものは減点しない。`,
        ],
      ),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: LIGHTS_OFF_SCORE_MAXIMUMS.speed,
        rule: result.speedRule,
        formula: [
          {
            label: "盤面把握",
            durationMs: LIGHTS_OFF_SPEED_INITIAL_RECOGNITION_MS,
          },
          {
            label: "最少",
            count: result.minimumPressCount,
            unit: "マス",
            durationMsPerUnit: LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS,
          },
        ],
      }),
    ),
  ];
}
