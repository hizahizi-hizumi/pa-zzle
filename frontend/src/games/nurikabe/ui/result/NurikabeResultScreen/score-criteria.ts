import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { NurikabeResult } from "@/games/nurikabe/play/use-nurikabe-play";
import {
  NURIKABE_SCORE_MAXIMUMS,
  NURIKABE_SEA_ERASURE_PENALTY,
  NURIKABE_SPEED_INITIAL_RECOGNITION_MS,
  NURIKABE_SPEED_PER_SEA_CELL_MS,
} from "@/games/nurikabe/score";
import { NURIKABE_CONSECUTIVE_PRESS_MS } from "@/games/nurikabe/session/session";
import { NURIKABE_SEA_ERASURE_LABEL } from "@/games/nurikabe/ui/score-vocabulary";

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
          `${NURIKABE_SEA_ERASURE_LABEL}は、塗った海を、押す・なぞる・${formatOperationName("undo")}・${formatOperationName("restart")}で海でなくしたマス。同じマスを${NURIKABE_CONSECUTIVE_PRESS_MS / 1_000}秒以内に続けて押して、空白から島の印へ巡らせる途中の海は数えない。`,
        ],
      ),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: NURIKABE_SCORE_MAXIMUMS.speed,
        rule: result.speedRule,
        formula: [
          {
            label: "盤面把握",
            durationMs: NURIKABE_SPEED_INITIAL_RECOGNITION_MS,
          },
          {
            label: "塗る海",
            count: result.workload.seaCellCount,
            unit: "マス",
            durationMsPerUnit: NURIKABE_SPEED_PER_SEA_CELL_MS,
          },
        ],
      }),
    ),
  ];
}
