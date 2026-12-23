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
  NUMBER_SNAKE_SCORE_MAXIMUMS,
  NUMBER_SNAKE_SPEED_INITIAL_RECOGNITION_MS,
  NUMBER_SNAKE_SPEED_PER_CELL_READING_MS,
  NUMBER_SNAKE_SPEED_PER_HIDDEN_NUMBER_MS,
  NUMBER_SNAKE_SPEED_PER_IMMEDIATE_CONTRADICTION_MS,
  NUMBER_SNAKE_SPEED_PER_LOOKAHEAD_MS,
  NUMBER_SNAKE_WITHDRAWAL_PENALTY,
} from "@/games/number-snake/score";
import { NUMBER_SNAKE_WITHDRAWAL_LABEL } from "@/games/number-snake/ui/score-vocabulary";

function listSpeedFormula({
  hiddenNumberCount,
  cellReadingCount,
  immediateContradictionCount,
  lookaheadCount,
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
            subject: NUMBER_SNAKE_WITHDRAWAL_LABEL,
            unit: "回",
            points: NUMBER_SNAKE_WITHDRAWAL_PENALTY,
          },
        ],
        [
          `置いた数字を、押すか${formatOperationName("undo")}か${formatOperationName("restart")}で盤面から消した回数。一度に何個消えても1回と数え、置いた直後に消したときは数えない。${formatOperationName("undo")}と${formatOperationName("restart")}の回数そのものは減点しない。`,
        ],
      ),
    ),
  ];
}
