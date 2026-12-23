import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
  type SpeedFormulaTerm,
} from "@/components/game-result-score-criteria";
import type { LoopPuzzleResult } from "@/games/loop-puzzle/play/use-loop-puzzle-play";
import {
  LOOP_PUZZLE_SCORE_MAXIMUMS,
  LOOP_PUZZLE_SPEED_INITIAL_RECOGNITION_MS,
  LOOP_PUZZLE_SPEED_PER_BASIC_STALL_MS,
  LOOP_PUZZLE_SPEED_PER_LINE_MS,
  LOOP_PUZZLE_SPEED_PER_LOOKAHEAD_STALL_MS,
} from "@/games/loop-puzzle/score";

function listSpeedFormula({
  lineCount,
  basicStallCount,
  lookaheadStallCount,
}: LoopPuzzleResult["workload"]): SpeedFormulaTerm[] {
  const readingTerms = [
    {
      label: "角や輪の形から決める所",
      count: basicStallCount,
      unit: "回",
      durationMsPerUnit: LOOP_PUZZLE_SPEED_PER_BASIC_STALL_MS,
    },
    {
      label: "先を読む所",
      count: lookaheadStallCount,
      unit: "回",
      durationMsPerUnit: LOOP_PUZZLE_SPEED_PER_LOOKAHEAD_STALL_MS,
    },
  ] as const satisfies readonly SpeedFormulaTerm[];
  return [
    { label: "盤面把握", durationMs: LOOP_PUZZLE_SPEED_INITIAL_RECOGNITION_MS },
    {
      label: "輪の柵",
      count: lineCount,
      unit: "か所",
      durationMsPerUnit: LOOP_PUZZLE_SPEED_PER_LINE_MS,
    },
    ...readingTerms.filter(({ count }) => count > 0),
  ];
}

export function getLoopPuzzleScoreCriteria(
  result: LoopPuzzleResult,
): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: LOOP_PUZZLE_SCORE_MAXIMUMS.speed,
        rule: result.speedRule,
        formula: listSpeedFormula(result.workload),
        notes: [
          `柵の立て直し・×の付け外し・${formatOperationName("undo")}・${formatOperationName("restart")}では減点しない。`,
        ],
      }),
    ),
  ];
}
