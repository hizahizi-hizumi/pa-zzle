import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { LightsOffResult } from "@/games/lights-off/play/use-lights-off-play";
import {
  LIGHTS_OFF_EXTRA_MOVE_PENALTY,
  LIGHTS_OFF_SCORE_MAXIMUMS,
  LIGHTS_OFF_SPEED_INITIAL_RECOGNITION_MS,
  LIGHTS_OFF_SPEED_PER_IMAGINED_PRESS_MS,
  LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS,
} from "@/games/lights-off/score";

const IMAGINED_PRESS_LABEL = "確かめるマス";

export function getLightsOffScoreCriteria({
  speedRule,
  workload,
}: LightsOffResult): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        LIGHTS_OFF_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: "余分な手数",
            unit: "手",
            points: LIGHTS_OFF_EXTRA_MOVE_PENALTY,
          },
        ],
        [
          `余分な手数は、最短の${workload.minimumPressCount}手より多い分。続けて同じマスを2回押した手は数えない。${formatOperationName("restart")}の前の手は数える。`,
        ],
      ),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: LIGHTS_OFF_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        formula: [
          {
            label: "盤面把握",
            durationMs: LIGHTS_OFF_SPEED_INITIAL_RECOGNITION_MS,
          },
          {
            label: "最短",
            count: workload.minimumPressCount,
            unit: "手",
            durationMsPerUnit: LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS,
          },
          {
            label: IMAGINED_PRESS_LABEL,
            count: workload.imaginedPressCount,
            unit: "か所",
            durationMsPerUnit: LIGHTS_OFF_SPEED_PER_IMAGINED_PRESS_MS,
          },
        ],
        notes: [
          `${IMAGINED_PRESS_LABEL}は、押すマスを決めるまでに、頭の中で押してみるマスの数。`,
        ],
      }),
    ),
  ];
}
