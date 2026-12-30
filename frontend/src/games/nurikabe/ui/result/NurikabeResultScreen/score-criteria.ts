import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
  type SpeedFormulaTerm,
} from "@/components/game-result-score-criteria";
import type { NurikabeResult } from "@/games/nurikabe/play/use-nurikabe-play";
import {
  NURIKABE_SCORE_MAXIMUMS,
  NURIKABE_SEA_ERASURE_PENALTY,
  NURIKABE_SPEED_INITIAL_RECOGNITION_MS,
  NURIKABE_SPEED_PER_HARD_ROUND_MS,
  NURIKABE_SPEED_PER_ROUND_MS,
  NURIKABE_SPEED_PER_SEA_CELL_MS,
} from "@/games/nurikabe/score";
import {
  NURIKABE_SEA_ERASURE_LABEL,
  NURIKABE_WORKLOAD_VOCABULARY,
} from "@/games/nurikabe/ui/score-vocabulary";

function listSpeedFormula({
  seaCellCount,
  roundCount,
  hardRoundCount,
}: NurikabeResult["workload"]): SpeedFormulaTerm[] {
  return [
    { label: "盤面把握", durationMs: NURIKABE_SPEED_INITIAL_RECOGNITION_MS },
    {
      ...NURIKABE_WORKLOAD_VOCABULARY.seaCellCount,
      count: seaCellCount,
      durationMsPerUnit: NURIKABE_SPEED_PER_SEA_CELL_MS,
    },
    {
      ...NURIKABE_WORKLOAD_VOCABULARY.roundCount,
      count: roundCount,
      durationMsPerUnit: NURIKABE_SPEED_PER_ROUND_MS,
    },
    ...(hardRoundCount > 0
      ? [
          {
            ...NURIKABE_WORKLOAD_VOCABULARY.hardRoundCount,
            count: hardRoundCount,
            durationMsPerUnit: NURIKABE_SPEED_PER_HARD_ROUND_MS,
          } as const,
        ]
      : []),
  ];
}

export function getNurikabeScoreCriteria(
  result: NurikabeResult,
): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        NURIKABE_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: NURIKABE_SEA_ERASURE_LABEL,
            unit: "マス",
            points: NURIKABE_SEA_ERASURE_PENALTY,
          },
        ],
        [
          `${NURIKABE_SEA_ERASURE_LABEL}は、壁を塗ってほかのマスを触った後に、その壁を庭の印か空白に変えたマスの数。${formatOperationName("undo")}で消えた壁も同じ。${formatOperationName("restart")}では、触る前の壁も数える。消した後ほかのマスを触る前に塗り直したマスと、${formatOperationName("undo")}で壁に戻したマスは数えない。`,
        ],
      ),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: NURIKABE_SCORE_MAXIMUMS.speed,
        rule: result.speedRule,
        formula: listSpeedFormula(result.workload),
      }),
    ),
  ];
}
