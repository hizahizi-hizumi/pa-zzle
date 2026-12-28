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
  LIGHTS_OFF_SPEED_PER_IMAGINED_PRESS_MS,
  LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS,
} from "@/games/lights-off/score";
import {
  LIGHTS_OFF_EXTRA_MARK_LABEL,
  LIGHTS_OFF_IMAGINED_PRESS_LABEL,
  LIGHTS_OFF_REMOVED_MARK_LABEL,
} from "@/games/lights-off/ui/score-vocabulary";

export function getLightsOffScoreCriteria({
  speedRule,
  workload,
}: LightsOffResult): GameResultScoreCriteria {
  const restart = formatOperationName("restart");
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
          `${LIGHTS_OFF_REMOVED_MARK_LABEL}は、印を付けて、ほかのマスを押してから消した印の数。ほかのマスを押す前に消した印と、消してすぐ付け直した印は数えない。`,
          `${restart}では、付いていた印を全部数える。${restart}の回数そのものは減点しない。`,
          `${LIGHTS_OFF_EXTRA_MARK_LABEL}は、消し終えた盤面の印が最少の${workload.minimumPressCount}マスより多い分。`,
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
            label: "最少",
            count: workload.minimumPressCount,
            unit: "マス",
            durationMsPerUnit: LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS,
          },
          {
            label: LIGHTS_OFF_IMAGINED_PRESS_LABEL,
            count: workload.imaginedPressCount,
            unit: "か所",
            durationMsPerUnit: LIGHTS_OFF_SPEED_PER_IMAGINED_PRESS_MS,
          },
        ],
        notes: [
          `${LIGHTS_OFF_IMAGINED_PRESS_LABEL}は、必ず押すマスを決めるまでに、頭の中で押してみるマスの数。問題ごとに決まっている。`,
        ],
      }),
    ),
  ];
}
