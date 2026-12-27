import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import type { BridgesDifficulty } from "@/games/bridges/difficulty";
import { BRIDGES_DISPLAY_NAME } from "@/games/bridges/display-name";
import type { BridgesResult } from "@/games/bridges/play/use-bridges-play";
import { BRIDGES_SCORE_MAXIMUMS } from "@/games/bridges/score";
import { getBridgesScoreCriteria } from "@/games/bridges/ui/result/BridgesResultScreen/score-criteria";
import { getDifficultyLabel } from "@/games/difficulty";
import type { GamePlayResultScreenProps } from "@/games/play";

type BridgesResultScreenProps = GamePlayResultScreenProps<
  BridgesDifficulty,
  BridgesResult
>;

function listScoreBreakdown(result: BridgesResult) {
  return [
    ...listScoreBreakdownMetrics(result.score, BRIDGES_SCORE_MAXIMUMS),
    createOperationCountMetric("undo", result.undoCount),
    createOperationCountMetric("restart", result.restartCount),
    createCountMetric("交わる橋に阻まれた", result.blockedCount, "回"),
  ];
}

export function BridgesResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: BridgesResultScreenProps) {
  return (
    <GameResultScreen
      gameName={BRIDGES_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      metrics={[
        createElapsedTimeMetric(result),
        createSpeedFullScoreMetric(result.speedRule),
      ]}
      score={result.score.total}
      scoreBreakdown={listScoreBreakdown(result)}
      scoreCriteria={getBridgesScoreCriteria(result)}
      recordFeedback={recordFeedback}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
