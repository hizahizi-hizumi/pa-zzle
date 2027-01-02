import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { PipePuzzleDifficulty } from "@/games/pipe-puzzle/difficulty";
import { PIPE_PUZZLE_DISPLAY_NAME } from "@/games/pipe-puzzle/display-name";
import type { PipePuzzleResult } from "@/games/pipe-puzzle/play/use-pipe-puzzle-play";
import { PIPE_PUZZLE_SCORE_MAXIMUMS } from "@/games/pipe-puzzle/score";
import { getPipePuzzleScoreCriteria } from "@/games/pipe-puzzle/ui/result/PipePuzzleResultScreen/score-criteria";
import type { GamePlayResultScreenProps } from "@/games/play";

type PipePuzzleResultScreenProps = GamePlayResultScreenProps<
  PipePuzzleDifficulty,
  PipePuzzleResult
>;

export function PipePuzzleResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: PipePuzzleResultScreenProps) {
  return (
    <GameResultScreen
      gameName={PIPE_PUZZLE_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createSpeedFullScoreMetric(result.speedRule),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, PIPE_PUZZLE_SCORE_MAXIMUMS),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getPipePuzzleScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
