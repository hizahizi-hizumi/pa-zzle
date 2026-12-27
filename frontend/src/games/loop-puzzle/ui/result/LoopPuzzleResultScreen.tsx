import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { LoopPuzzleDifficulty } from "@/games/loop-puzzle/difficulty";
import { LOOP_PUZZLE_DISPLAY_NAME } from "@/games/loop-puzzle/display-name";
import type { LoopPuzzleResult } from "@/games/loop-puzzle/play/use-loop-puzzle-play";
import { LOOP_PUZZLE_SCORE_MAXIMUMS } from "@/games/loop-puzzle/score";
import { getLoopPuzzleScoreCriteria } from "@/games/loop-puzzle/ui/result/LoopPuzzleResultScreen/score-criteria";
import type { GamePlayResultScreenProps } from "@/games/play";

type LoopPuzzleResultScreenProps = GamePlayResultScreenProps<
  LoopPuzzleDifficulty,
  LoopPuzzleResult
>;

export function LoopPuzzleResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: LoopPuzzleResultScreenProps) {
  return (
    <GameResultScreen
      gameName={LOOP_PUZZLE_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createSpeedFullScoreMetric(result.speedRule),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, LOOP_PUZZLE_SCORE_MAXIMUMS),
        createOperationCountMetric("undo", result.undoCount),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getLoopPuzzleScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
