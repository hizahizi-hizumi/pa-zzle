import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
  type SpeedFormulaTerm,
} from "@/components/game-result-score-criteria";
import type { PipePuzzleResult } from "@/games/pipe-puzzle/play/use-pipe-puzzle-play";
import {
  PIPE_PUZZLE_SCORE_MAXIMUMS,
  PIPE_PUZZLE_SPEED_INITIAL_RECOGNITION_MS,
  PIPE_PUZZLE_SPEED_PER_REQUIRED_TURN_MS,
  PIPE_PUZZLE_SPEED_PER_TRIAL_PIPE_MS,
} from "@/games/pipe-puzzle/score";

function listSpeedFormula({
  requiredTurnCount,
  trialPipeCount,
}: PipePuzzleResult["workload"]): SpeedFormulaTerm[] {
  const trialTerm: SpeedFormulaTerm = {
    label: "仮に向けて先を確かめるパイプ",
    count: trialPipeCount,
    unit: "本",
    durationMsPerUnit: PIPE_PUZZLE_SPEED_PER_TRIAL_PIPE_MS,
  };
  return [
    { label: "盤面把握", durationMs: PIPE_PUZZLE_SPEED_INITIAL_RECOGNITION_MS },
    {
      label: "最初の向きから正しい向きまで回す",
      count: requiredTurnCount,
      unit: "回",
      durationMsPerUnit: PIPE_PUZZLE_SPEED_PER_REQUIRED_TURN_MS,
    },
    ...(trialPipeCount > 0 ? [trialTerm] : []),
  ];
}

export function getPipePuzzleScoreCriteria({
  speedRule,
  workload,
}: PipePuzzleResult): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: PIPE_PUZZLE_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        formula: listSpeedFormula(workload),
        notes: [
          `余分に回した分・固定の付け外し・${formatOperationName("restart")}では減点しない。`,
        ],
      }),
    ),
  ];
}
