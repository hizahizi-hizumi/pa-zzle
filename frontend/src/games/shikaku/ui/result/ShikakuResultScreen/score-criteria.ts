import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { ShikakuResult } from "@/games/shikaku/play/use-shikaku-play";
import {
  SHIKAKU_MISPLACED_RECTANGLE_PENALTY,
  SHIKAKU_SCORE_MAXIMUMS,
  SHIKAKU_SPEED_INITIAL_RECOGNITION_MS,
  SHIKAKU_SPEED_PER_CELL_MS,
  SHIKAKU_SPEED_PER_CLUE_MS,
} from "@/games/shikaku/score";
import {
  SHIKAKU_MISPLACED_RECTANGLE_DEFINITION,
  SHIKAKU_MISPLACED_RECTANGLE_LABEL,
} from "@/games/shikaku/ui/score-vocabulary";

export function getShikakuScoreCriteria({
  speedRule,
  workload,
}: ShikakuResult): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: SHIKAKU_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        formula: [
          {
            label: "盤面把握",
            durationMs: SHIKAKU_SPEED_INITIAL_RECOGNITION_MS,
          },
          {
            label: "盤面",
            count: workload.cellCount,
            unit: "マス",
            durationMsPerUnit: SHIKAKU_SPEED_PER_CELL_MS,
          },
          {
            label: "数字",
            count: workload.clueCount,
            unit: "個",
            durationMsPerUnit: SHIKAKU_SPEED_PER_CLUE_MS,
          },
        ],
      }),
    ),
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        SHIKAKU_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: SHIKAKU_MISPLACED_RECTANGLE_LABEL,
            unit: "回",
            points: SHIKAKU_MISPLACED_RECTANGLE_PENALTY,
          },
        ],
        [
          `${SHIKAKU_MISPLACED_RECTANGLE_LABEL}は、${SHIKAKU_MISPLACED_RECTANGLE_DEFINITION}赤い四角と、${formatOperationName("undo")}・${formatOperationName("restart")}の回数は減点しない。`,
        ],
      ),
    ),
  ];
}
