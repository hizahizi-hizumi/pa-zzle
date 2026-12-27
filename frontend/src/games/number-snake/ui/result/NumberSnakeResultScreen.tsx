import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { NumberSnakeDifficulty } from "@/games/number-snake/difficulty";
import { NUMBER_SNAKE_DISPLAY_NAME } from "@/games/number-snake/display-name";
import type { NumberSnakeResult } from "@/games/number-snake/play/use-number-snake-play";
import { NUMBER_SNAKE_SCORE_MAXIMUMS } from "@/games/number-snake/score";
import { getNumberSnakeScoreCriteria } from "@/games/number-snake/ui/result/NumberSnakeResultScreen/score-criteria";
import { NUMBER_SNAKE_CORRECTION_LABEL } from "@/games/number-snake/ui/score-vocabulary";
import type { GamePlayResultScreenProps } from "@/games/play";

type NumberSnakeResultScreenProps = GamePlayResultScreenProps<
  NumberSnakeDifficulty,
  NumberSnakeResult
>;

function createCorrectionMetric({ correctionCount }: NumberSnakeResult) {
  return createCountMetric(
    NUMBER_SNAKE_CORRECTION_LABEL,
    correctionCount,
    "回",
    "correction-count",
  );
}

export function NumberSnakeResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: NumberSnakeResultScreenProps) {
  return (
    <GameResultScreen
      gameName={NUMBER_SNAKE_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createCorrectionMetric(result),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, NUMBER_SNAKE_SCORE_MAXIMUMS),
        createSpeedFullScoreMetric(result.speedRule),
        createCorrectionMetric(result),
        createOperationCountMetric("undo", result.undoCount),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getNumberSnakeScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
