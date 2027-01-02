import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createMoveCountMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { GamePlayResultScreenProps } from "@/games/play";
import type { RopeUntangleDifficulty } from "@/games/rope-untangle/difficulty";
import { ROPE_UNTANGLE_DISPLAY_NAME } from "@/games/rope-untangle/display-name";
import type { RopeUntangleResult } from "@/games/rope-untangle/play/use-rope-untangle-play";
import { ROPE_UNTANGLE_SCORE_MAXIMUMS } from "@/games/rope-untangle/score";
import { getRopeUntangleScoreCriteria } from "@/games/rope-untangle/ui/result/RopeUntangleResultScreen/score-criteria";

type RopeUntangleResultScreenProps = GamePlayResultScreenProps<
  RopeUntangleDifficulty,
  RopeUntangleResult
>;

export function RopeUntangleResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: RopeUntangleResultScreenProps) {
  return (
    <GameResultScreen
      gameName={ROPE_UNTANGLE_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[createMoveCountMetric(result), createElapsedTimeMetric(result)]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(
          result.score,
          ROPE_UNTANGLE_SCORE_MAXIMUMS,
        ),
        createCountMetric("最短手数", result.workload.minimumMoveCount, "手"),
        createSpeedFullScoreMetric(result.speedRule),
        createCountMetric("完成時の手数", result.completionMoveCount, "手"),
        createOperationCountMetric("undo", result.undoCount),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getRopeUntangleScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
