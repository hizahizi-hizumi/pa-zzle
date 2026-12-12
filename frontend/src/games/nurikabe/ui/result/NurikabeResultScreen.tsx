import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { NurikabeDifficulty } from "@/games/nurikabe/difficulty";
import { NURIKABE_DISPLAY_NAME } from "@/games/nurikabe/display-name";
import type { NurikabeResult } from "@/games/nurikabe/play/use-nurikabe-play";
import { NURIKABE_SCORE_MAXIMUMS } from "@/games/nurikabe/score";
import { getNurikabeScoreCriteria } from "@/games/nurikabe/ui/result/NurikabeResultScreen/score-criteria";
import { NURIKABE_SEA_ERASURE_LABEL } from "@/games/nurikabe/ui/score-vocabulary";
import type { GamePlayResultScreenProps } from "@/games/play";

type NurikabeResultScreenProps = GamePlayResultScreenProps<
  NurikabeDifficulty,
  NurikabeResult
>;

export function NurikabeResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: NurikabeResultScreenProps) {
  return (
    <GameResultScreen
      gameName={NURIKABE_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createCountMetric(
          NURIKABE_SEA_ERASURE_LABEL,
          result.seaErasureCount,
          "マス",
          "sea-erasure-count",
        ),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, NURIKABE_SCORE_MAXIMUMS),
        createOperationCountMetric("undo", result.undoCount),
        createOperationCountMetric("restart", result.restartCount),
        createSpeedFullScoreMetric(result.speedRule),
        createCountMetric("塗る海", result.workload.seaCellCount, "マス"),
        createCountMetric(
          "決まるマスを探す局面",
          result.workload.roundCount,
          "回",
        ),
        createCountMetric(
          "盤を広く読む局面",
          result.workload.hardRoundCount,
          "回",
        ),
      ]}
      scoreCriteria={getNurikabeScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
