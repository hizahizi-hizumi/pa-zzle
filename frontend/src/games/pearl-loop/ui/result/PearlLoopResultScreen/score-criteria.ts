import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
  type SpeedFormulaTerm,
} from "@/components/game-result-score-criteria";
import type { PearlLoopResult } from "@/games/pearl-loop/play/use-pearl-loop-play";
import {
  PEARL_LOOP_SCORE_MAXIMUMS,
  PEARL_LOOP_SPEED_INITIAL_RECOGNITION_MS,
  PEARL_LOOP_SPEED_PER_PEARL_MS,
  PEARL_LOOP_SPEED_PER_THREAD_MS,
} from "@/games/pearl-loop/score";

function listSpeedFormula({
  threadCount,
  pearlCount,
}: PearlLoopResult["workload"]): SpeedFormulaTerm[] {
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
