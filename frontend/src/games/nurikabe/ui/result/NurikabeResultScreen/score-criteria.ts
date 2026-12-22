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
import { NURIKABE_CONSECUTIVE_PRESS_MS } from "@/games/nurikabe/session/session";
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
          `${NURIKABE_SEA_ERASURE_LABEL}は、塗った海を、押す・${formatOperationName("undo")}・${formatOperationName("restart")}で海でなくしたマス。同じマスを${NURIKABE_CONSECUTIVE_PRESS_MS / 1_000}秒以内に続けて押して、空白から島の印へ巡らせる途中の海は数えない。${formatOperationName("undo")}で海に戻したマスは、消した数から外す。`,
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
