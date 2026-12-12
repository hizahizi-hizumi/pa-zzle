import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
  type SpeedFormulaTerm,
} from "@/components/game-result-score-criteria";
import type { LightUpResult } from "@/games/light-up/play/use-light-up-play";
import {
  LIGHT_UP_REMOVED_BULB_PENALTY,
  LIGHT_UP_SCORE_MAXIMUMS,
  LIGHT_UP_SPEED_INITIAL_RECOGNITION_MS,
  LIGHT_UP_SPEED_PER_BASIC_ROUND_MS,
  LIGHT_UP_SPEED_PER_CHAIN_LOOKAHEAD_MS,
  LIGHT_UP_SPEED_PER_SINGLE_LOOKAHEAD_MS,
  LIGHT_UP_SPEED_PER_WHITE_CELL_MS,
} from "@/games/light-up/score";
import {
  LIGHT_UP_FLOOR_LABEL,
  LIGHT_UP_REMOVED_BULB_LABEL,
} from "@/games/light-up/ui/score-vocabulary";

/** 読む所が無い問題では、その項を出さない。 */
function listSpeedFormula({
  whiteCellCount,
  basicRoundCount,
  singleLookaheadStallCount,
  chainStallCount,
}: LightUpResult["workload"]): SpeedFormulaTerm[] {
  const lookaheadTerms = [
    {
      label: "1手先を読む所",
      count: singleLookaheadStallCount,
      unit: "回",
      durationMsPerUnit: LIGHT_UP_SPEED_PER_SINGLE_LOOKAHEAD_MS,
    },
    {
      label: "2手先以上を読む所",
      count: chainStallCount,
      unit: "回",
      durationMsPerUnit: LIGHT_UP_SPEED_PER_CHAIN_LOOKAHEAD_MS,
    },
  ] as const satisfies readonly SpeedFormulaTerm[];
  return [
    { label: "盤面把握", durationMs: LIGHT_UP_SPEED_INITIAL_RECOGNITION_MS },
    {
      label: LIGHT_UP_FLOOR_LABEL,
      count: whiteCellCount,
      unit: "マス",
      durationMsPerUnit: LIGHT_UP_SPEED_PER_WHITE_CELL_MS,
    },
    {
      label: "決められる所を探し直す",
      count: basicRoundCount,
      unit: "回",
      durationMsPerUnit: LIGHT_UP_SPEED_PER_BASIC_ROUND_MS,
    },
    ...lookaheadTerms.filter(({ count }) => count > 0),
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
            subject: LIGHT_UP_REMOVED_BULB_LABEL,
            unit: "個",
            points: LIGHT_UP_REMOVED_BULB_PENALTY,
          },
        ],
        [
          `${LIGHT_UP_REMOVED_BULB_LABEL}は、ほかのマスを押した後で消えた電球の数で、${formatOperationName("undo")}や${formatOperationName("restart")}で消えた電球も数える。続けて押して印へ進める間は数えない。${formatOperationName("undo")}と${formatOperationName("restart")}の回数そのものは減点しない。`,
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
