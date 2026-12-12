import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createOperationPenalty,
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
  type SpeedFormulaTerm,
} from "@/components/game-result-score-criteria";
import type { LightUpResult } from "@/games/light-up/play/use-light-up-play";
import {
  LIGHT_UP_REMOVED_BULB_PENALTY,
  LIGHT_UP_RESTART_PENALTY,
  LIGHT_UP_SCORE_MAXIMUMS,
  LIGHT_UP_SPEED_INITIAL_RECOGNITION_MS,
  LIGHT_UP_SPEED_PER_WHITE_CELL_MS,
  LIGHT_UP_UNDO_PENALTY,
} from "@/games/light-up/score";

function listSpeedFormula({
  whiteCellCount,
}: LightUpResult["workload"]): SpeedFormulaTerm[] {
  return [
    { label: "盤面把握", durationMs: LIGHT_UP_SPEED_INITIAL_RECOGNITION_MS },
    {
      label: "白いマス",
      count: whiteCellCount,
      unit: "マス",
      durationMsPerUnit: LIGHT_UP_SPEED_PER_WHITE_CELL_MS,
    },
  ];
}

export function getLightUpScoreCriteria(
  result: LightUpResult,
): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        LIGHT_UP_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: "外した電球",
            unit: "個",
            points: LIGHT_UP_REMOVED_BULB_PENALTY,
          },
          createOperationPenalty("restart", LIGHT_UP_RESTART_PENALTY),
          createOperationPenalty("undo", LIGHT_UP_UNDO_PENALTY),
        ],
        [
          `外した電球は、置いた電球を、ほかのマスを押した後で戻って外した数で、続けて押して印へ進める間と、${formatOperationName("undo")}で取り消した操作は数えない。`,
        ],
      ),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: LIGHT_UP_SCORE_MAXIMUMS.speed,
        rule: result.speedRule,
        formula: listSpeedFormula(result.workload),
      }),
    ),
  ];
}
