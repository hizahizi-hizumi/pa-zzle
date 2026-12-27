import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { PearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import { PEARL_LOOP_DISPLAY_NAME } from "@/games/pearl-loop/display-name";
import type { PearlLoopResult } from "@/games/pearl-loop/play/use-pearl-loop-play";
import { PEARL_LOOP_SCORE_MAXIMUMS } from "@/games/pearl-loop/score";
import { getPearlLoopScoreCriteria } from "@/games/pearl-loop/ui/result/PearlLoopResultScreen/score-criteria";
import type { GamePlayResultScreenProps } from "@/games/play";

type PearlLoopResultScreenProps = GamePlayResultScreenProps<
  PearlLoopDifficulty,
  PearlLoopResult
>;

export function PearlLoopResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: PearlLoopResultScreenProps) {
  return (
    <GameResultScreen
      gameName={PEARL_LOOP_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createSpeedFullScoreMetric(result.speedRule),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, PEARL_LOOP_SCORE_MAXIMUMS),
        createOperationCountMetric("undo", result.undoCount),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getPearlLoopScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
