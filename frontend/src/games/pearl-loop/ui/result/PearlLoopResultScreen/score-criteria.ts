import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
  type SpeedFormulaTerm,
} from "@/components/game-result-score-criteria";
import type { PearlLoopResult } from "@/games/pearl-loop/play/use-pearl-loop-play";
import {
  countPearlLoopLinkStalls,
  PEARL_LOOP_SCORE_MAXIMUMS,
  PEARL_LOOP_SPEED_INITIAL_RECOGNITION_MS,
  PEARL_LOOP_SPEED_PER_LINK_STALL_MS,
  PEARL_LOOP_SPEED_PER_LOOKAHEAD_MS,
  PEARL_LOOP_SPEED_PER_PEARL_MS,
  PEARL_LOOP_SPEED_PER_ROUND_MS,
  PEARL_LOOP_SPEED_PER_THREAD_MS,
} from "@/games/pearl-loop/score";
import {
  PEARL_LOOP_LINK_STALL_LABEL,
  PEARL_LOOP_LOOKAHEAD_LABEL,
  PEARL_LOOP_ROUND_LABEL,
} from "@/games/pearl-loop/ui/score-vocabulary";

function listSpeedFormula(
  workload: PearlLoopResult["workload"],
): SpeedFormulaTerm[] {
  const { threadCount, pearlCount, roundCount, lookaheadCount } = workload;
  const stallTerms = [
    {
      label: PEARL_LOOP_LINK_STALL_LABEL,
      count: countPearlLoopLinkStalls(workload),
      unit: "回",
      durationMsPerUnit: PEARL_LOOP_SPEED_PER_LINK_STALL_MS,
    },
    {
      label: PEARL_LOOP_LOOKAHEAD_LABEL,
      count: lookaheadCount,
      unit: "回",
      durationMsPerUnit: PEARL_LOOP_SPEED_PER_LOOKAHEAD_MS,
    },
  ] as const satisfies readonly SpeedFormulaTerm[];
  return [
    { label: "盤面把握", durationMs: PEARL_LOOP_SPEED_INITIAL_RECOGNITION_MS },
    {
      label: "輪の糸",
      count: threadCount,
      unit: "本",
      durationMsPerUnit: PEARL_LOOP_SPEED_PER_THREAD_MS,
    },
    {
      label: "真珠",
      count: pearlCount,
      unit: "個",
      durationMsPerUnit: PEARL_LOOP_SPEED_PER_PEARL_MS,
    },
    {
      label: PEARL_LOOP_ROUND_LABEL,
      count: roundCount,
      unit: "回",
      durationMsPerUnit: PEARL_LOOP_SPEED_PER_ROUND_MS,
    },
    ...stallTerms.filter(({ count }) => count > 0),
  ];
}

export function getPearlLoopScoreCriteria(
  result: PearlLoopResult,
): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: PEARL_LOOP_SCORE_MAXIMUMS.speed,
        rule: result.speedRule,
        formula: listSpeedFormula(result.workload),
        notes: [
          `糸の引き直し・×の付け外し・${formatOperationName("undo")}・${formatOperationName("restart")}では減点しない。`,
        ],
      }),
    ),
  ];
}
