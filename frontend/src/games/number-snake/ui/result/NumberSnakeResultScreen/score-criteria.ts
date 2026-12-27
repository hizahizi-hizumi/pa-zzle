import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
  type SpeedFormulaTerm,
} from "@/components/game-result-score-criteria";
import type { NumberSnakeResult } from "@/games/number-snake/play/use-number-snake-play";
import {
  NUMBER_SNAKE_CORRECTION_PENALTY,
  NUMBER_SNAKE_SCORE_MAXIMUMS,
  NUMBER_SNAKE_SPEED_INITIAL_RECOGNITION_MS,
  NUMBER_SNAKE_SPEED_PER_CELL_READING_MS,
  NUMBER_SNAKE_SPEED_PER_HELD_NUMBER_MS,
  NUMBER_SNAKE_SPEED_PER_HIDDEN_NUMBER_MS,
  NUMBER_SNAKE_SPEED_PER_IMMEDIATE_CONTRADICTION_MS,
  NUMBER_SNAKE_SPEED_PER_LOOKAHEAD_MS,
} from "@/games/number-snake/score";
import { NUMBER_SNAKE_CORRECTION_LABEL } from "@/games/number-snake/ui/score-vocabulary";

function listSpeedFormula({
  hiddenNumberCount,
  cellReadingCount,
  immediateContradictionCount,
  lookaheadCount,
  heldNumberCount,
}: NumberSnakeResult["workload"]): SpeedFormulaTerm[] {
  const readingTerms = [
    {
      label: "マスに入る数字から決める所",
      count: cellReadingCount,
      unit: "回",
      durationMsPerUnit: NUMBER_SNAKE_SPEED_PER_CELL_READING_MS,
    },
    {
      label: "1つ先を読む所",
      count: immediateContradictionCount,
      unit: "回",
      durationMsPerUnit: NUMBER_SNAKE_SPEED_PER_IMMEDIATE_CONTRADICTION_MS,
    },
    {
      label: "その先まで読む所",
      count: lookaheadCount,
      unit: "回",
      durationMsPerUnit: NUMBER_SNAKE_SPEED_PER_LOOKAHEAD_MS,
    },
    {
      label: "その間に頭の中で置く数字",
      count: heldNumberCount,
      unit: "個",
      durationMsPerUnit: NUMBER_SNAKE_SPEED_PER_HELD_NUMBER_MS,
    },
  ] as const satisfies readonly SpeedFormulaTerm[];
  return [
    {
      label: "盤面把握",
      durationMs: NUMBER_SNAKE_SPEED_INITIAL_RECOGNITION_MS,
    },
    {
      label: "置く数字",
      count: hiddenNumberCount,
      unit: "個",
      durationMsPerUnit: NUMBER_SNAKE_SPEED_PER_HIDDEN_NUMBER_MS,
    },
    ...readingTerms.filter(({ count }) => count > 0),
  ];
}

export function getNumberSnakeScoreCriteria(
  result: NumberSnakeResult,
): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: NUMBER_SNAKE_SCORE_MAXIMUMS.speed,
        rule: result.speedRule,
        formula: listSpeedFormula(result.workload),
      }),
    ),
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        NUMBER_SNAKE_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: NUMBER_SNAKE_CORRECTION_LABEL,
            unit: "回",
            points: NUMBER_SNAKE_CORRECTION_PENALTY,
          },
        ],
        [
          `置いた数字を、後から別のマスに置き直した回数。一緒に置き直した、つながった数字と、場所を入れ替えた2つの数字は、まとめて1回と数える。置いた直後の直しと、外して同じマスに置いた数字は数えない。${formatOperationName("undo")}と${formatOperationName("restart")}の回数そのものは減点しない。`,
        ],
      ),
    ),
  ];
}
