import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { GamePlayResultScreenProps } from "@/games/play";
import type { SkyscrapersDifficulty } from "@/games/skyscrapers/difficulty";
import { SKYSCRAPERS_DISPLAY_NAME } from "@/games/skyscrapers/display-name";
import type { SkyscrapersResult } from "@/games/skyscrapers/play/use-skyscrapers-play";
import { SKYSCRAPERS_SCORE_MAXIMUMS } from "@/games/skyscrapers/score";
import { getSkyscrapersScoreCriteria } from "@/games/skyscrapers/ui/result/SkyscrapersResultScreen/score-criteria";
import {
  SKYSCRAPERS_RETRACTION_LABEL,
  SKYSCRAPERS_RETRACTION_UNIT,
} from "@/games/skyscrapers/ui/score-vocabulary";

type SkyscrapersResultScreenProps = GamePlayResultScreenProps<
  SkyscrapersDifficulty,
  SkyscrapersResult
>;

export function SkyscrapersResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: SkyscrapersResultScreenProps) {
  return (
    <GameResultScreen
      gameName={SKYSCRAPERS_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createCountMetric(
          SKYSCRAPERS_RETRACTION_LABEL,
          result.retractionCount,
          SKYSCRAPERS_RETRACTION_UNIT,
          "retraction-count",
        ),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, SKYSCRAPERS_SCORE_MAXIMUMS),
        createSpeedFullScoreMetric(result.speedRule),
        createCountMetric(
          SKYSCRAPERS_RETRACTION_LABEL,
          result.retractionCount,
          SKYSCRAPERS_RETRACTION_UNIT,
        ),
        createOperationCountMetric("undo", result.undoCount),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getSkyscrapersScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
