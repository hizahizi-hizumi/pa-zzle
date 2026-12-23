import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
  type SpeedFormulaTerm,
} from "@/components/game-result-score-criteria";
import type { TentsResult } from "@/games/tents/play/use-tents-play";
import {
  countTentsTreesideStalls,
  TENTS_ALREADY_PITCHED_REMOVED_TENT_PENALTY,
  TENTS_REMOVED_TENT_PENALTY,
  TENTS_SCORE_MAXIMUMS,
  TENTS_SPEED_INITIAL_RECOGNITION_MS,
  TENTS_SPEED_PER_BASIC_ROUND_MS,
  TENTS_SPEED_PER_COMBINING_STALL_MS,
  TENTS_SPEED_PER_TREE_MS,
  TENTS_SPEED_PER_TREESIDE_STALL_MS,
} from "@/games/tents/score";
import {
  TENTS_ALREADY_PITCHED_REMOVED_TENT_LABEL,
  TENTS_REMOVED_TENT_LABEL,
  TENTS_TREE_LABEL,
} from "@/games/tents/ui/score-vocabulary";

function listSpeedFormula(
  workload: TentsResult["workload"],
): SpeedFormulaTerm[] {
  const stallTerms = [
    {
      label: "木のまわりを読む所",
      count: countTentsTreesideStalls(workload),
      unit: "回",
      durationMsPerUnit: TENTS_SPEED_PER_TREESIDE_STALL_MS,
    },
    {
      label: "行や列と木を合わせて読む所",
      count: workload.combiningStallCount,
      unit: "回",
      durationMsPerUnit: TENTS_SPEED_PER_COMBINING_STALL_MS,
    },
  ] as const satisfies readonly SpeedFormulaTerm[];
  return [
    { label: "盤面把握", durationMs: TENTS_SPEED_INITIAL_RECOGNITION_MS },
    {
      label: TENTS_TREE_LABEL,
      count: workload.treeCount,
      unit: "本",
      durationMsPerUnit: TENTS_SPEED_PER_TREE_MS,
    },
    {
      label: "決められる所を探し直す",
      count: workload.basicRoundCount,
      unit: "回",
      durationMsPerUnit: TENTS_SPEED_PER_BASIC_ROUND_MS,
    },
    ...stallTerms.filter(({ count }) => count > 0),
  ];
}

export function getTentsScoreCriteria(
  result: TentsResult,
): GameResultScoreCriteria {
  const undo = formatOperationName("undo");
  const restart = formatOperationName("restart");
  return [
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        TENTS_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: TENTS_REMOVED_TENT_LABEL,
            unit: "個",
            points: TENTS_REMOVED_TENT_PENALTY,
          },
          {
            subject: `${TENTS_ALREADY_PITCHED_REMOVED_TENT_LABEL}は`,
            unit: "個",
            points: TENTS_ALREADY_PITCHED_REMOVED_TENT_PENALTY,
          },
        ],
        [
          `テントを張ってほかのマスを触った後に外すと数え、触る前なら数えない。${undo}で消しても同じ。`,
          `${restart}では触る前のテントも数える。`,
        ],
      ),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: TENTS_SCORE_MAXIMUMS.speed,
        rule: result.speedRule,
        formula: listSpeedFormula(result.workload),
      }),
    ),
  ];
}
