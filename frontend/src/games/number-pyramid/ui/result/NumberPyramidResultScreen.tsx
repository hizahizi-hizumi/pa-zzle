import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { NumberPyramidDifficulty } from "@/games/number-pyramid/difficulty";
import { NUMBER_PYRAMID_DISPLAY_NAME } from "@/games/number-pyramid/display-name";
import type { NumberPyramidResult } from "@/games/number-pyramid/play/use-number-pyramid-play";
import { NUMBER_PYRAMID_SCORE_MAXIMUMS } from "@/games/number-pyramid/score";
import { getNumberPyramidScoreCriteria } from "@/games/number-pyramid/ui/result/NumberPyramidResultScreen/score-criteria";
import type { GamePlayResultScreenProps } from "@/games/play";

type NumberPyramidResultScreenProps = GamePlayResultScreenProps<
  NumberPyramidDifficulty,
  NumberPyramidResult
>;

export function NumberPyramidResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: NumberPyramidResultScreenProps) {
  return (
    <GameResultScreen
      gameName={NUMBER_PYRAMID_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createCountMetric(
          "入れ直し",
          result.correctionCount,
          "回",
          "correction-count",
        ),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(
          result.score,
          NUMBER_PYRAMID_SCORE_MAXIMUMS,
        ),
        createSpeedFullScoreMetric(result.speedRule),
        createCountMetric("入れ直し", result.correctionCount, "回"),
        createOperationCountMetric("undo", result.undoCount),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getNumberPyramidScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
