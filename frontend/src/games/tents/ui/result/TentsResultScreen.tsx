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
import type { TentsDifficulty } from "@/games/tents/difficulty";
import { TENTS_DISPLAY_NAME } from "@/games/tents/display-name";
import type { TentsResult } from "@/games/tents/play/use-tents-play";
import {
  TENTS_ALREADY_PITCHED_REMOVED_TENT_PENALTY,
  TENTS_SCORE_MAXIMUMS,
} from "@/games/tents/score";
import { getTentsScoreCriteria } from "@/games/tents/ui/result/TentsResultScreen/score-criteria";
import { TENTS_REMOVED_TENT_LABEL } from "@/games/tents/ui/score-vocabulary";

type TentsResultScreenProps = GamePlayResultScreenProps<
  TentsDifficulty,
  TentsResult
>;

export function TentsResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: TentsResultScreenProps) {
  return (
    <GameResultScreen
      gameName={TENTS_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createCountMetric(
          TENTS_REMOVED_TENT_LABEL,
          result.removedTentCount,
          "個",
          "removed-tent-count",
        ),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, TENTS_SCORE_MAXIMUMS),
        createSpeedFullScoreMetric(result.speedRule),
        createCountMetric(
          `${TENTS_ALREADY_PITCHED_REMOVED_TENT_PENALTY}点で引いたテント`,
          result.alreadyPitchedRemovedTentCount,
          "個",
        ),
        createOperationCountMetric("undo", result.undoCount),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getTentsScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
