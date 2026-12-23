import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { LineConnectDifficulty } from "@/games/line-connect/difficulty";
import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import type { LineConnectResult } from "@/games/line-connect/play/use-line-connect-play";
import { LINE_CONNECT_SCORE_MAXIMUMS } from "@/games/line-connect/score";
import { getLineConnectScoreCriteria } from "@/games/line-connect/ui/result/LineConnectResultScreen/score-criteria";
import { LINE_CONNECT_REROUTE_LABEL } from "@/games/line-connect/ui/score-vocabulary";
import type { GamePlayResultScreenProps } from "@/games/play";

type LineConnectResultScreenProps = GamePlayResultScreenProps<
  LineConnectDifficulty,
  LineConnectResult
>;

export function LineConnectResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: LineConnectResultScreenProps) {
  return (
    <GameResultScreen
      gameName={LINE_CONNECT_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createCountMetric(
          LINE_CONNECT_REROUTE_LABEL,
          result.rerouteCount,
          "回",
          "reroute-count",
        ),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, LINE_CONNECT_SCORE_MAXIMUMS),
        createCountMetric(
          LINE_CONNECT_REROUTE_LABEL,
          result.rerouteCount,
          "回",
        ),
        createSpeedFullScoreMetric(result.speedRule),
        createOperationCountMetric("undo", result.undoCount),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getLineConnectScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
