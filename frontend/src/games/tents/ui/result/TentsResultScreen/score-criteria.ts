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
  TENTS_CHAINED_REMOVED_TENT_PENALTY,
  TENTS_REMOVED_TENT_PENALTY,
  TENTS_SCORE_MAXIMUMS,
  TENTS_SPEED_INITIAL_RECOGNITION_MS,
  TENTS_SPEED_PER_BASIC_ROUND_MS,
  TENTS_SPEED_PER_COMBINING_STALL_MS,
  TENTS_SPEED_PER_TREE_MS,
  TENTS_SPEED_PER_TREESIDE_STALL_MS,
} from "@/games/tents/score";
import {
  TENTS_CHAINED_REMOVED_TENT_LABEL,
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
            subject: `${TENTS_CHAINED_REMOVED_TENT_LABEL}は`,
            unit: "個",
            points: TENTS_CHAINED_REMOVED_TENT_PENALTY,
          },
        ],
        [
          `${TENTS_REMOVED_TENT_LABEL}は、テントを張ってほかのマスか${restart}を押した後に消えたテントの数。`,
          `張った直後に続けて押すか${undo}で消したテントと、外した直後に続けて押すか${undo}で戻したテントは数えない。`,
          `ほかのマスを押した後は、${undo}で消しても1個と数える。`,
          "間に新しいテントを張らずに外した分を、続けて外したものとする。",
          `${undo}と${restart}の回数そのものは減点しない。`,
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
