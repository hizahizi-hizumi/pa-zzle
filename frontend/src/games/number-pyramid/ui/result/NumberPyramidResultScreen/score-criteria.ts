import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { NumberPyramidResult } from "@/games/number-pyramid/play/use-number-pyramid-play";
import {
  NUMBER_PYRAMID_CORRECTION_PENALTY,
  NUMBER_PYRAMID_SCORE_MAXIMUMS,
  NUMBER_PYRAMID_SPEED_INITIAL_RECOGNITION_MS,
  NUMBER_PYRAMID_SPEED_PER_EMPTY_CELL_MS,
} from "@/games/number-pyramid/score";

export function getNumberPyramidScoreCriteria({
  speedRule,
  workload,
}: NumberPyramidResult): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: NUMBER_PYRAMID_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        formula: [
          {
            label: "盤面把握",
            durationMs: NUMBER_PYRAMID_SPEED_INITIAL_RECOGNITION_MS,
          },
          {
            label: "空き",
            count: workload.emptyCellCount,
            unit: "マス",
            durationMsPerUnit: NUMBER_PYRAMID_SPEED_PER_EMPTY_CELL_MS,
          },
        ],
        notes: [],
      }),
    ),
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        NUMBER_PYRAMID_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: "入れ直し",
            unit: "回",
            points: NUMBER_PYRAMID_CORRECTION_PENALTY,
          },
        ],
        [
          `入れ直しは、数を入れてほかのマスを選んだ後で、その数を消すか変えること。${formatOperationName("undo")}・${formatOperationName("restart")}で消えたときも同じ。`,
          "空いたマスに新しい数を入れるまでに続けて直した分は、まとめて1回と数える。",
        ],
      ),
    ),
  ];
}
