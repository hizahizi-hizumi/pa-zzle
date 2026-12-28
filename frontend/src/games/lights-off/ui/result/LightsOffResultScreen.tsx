import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import { LIGHTS_OFF_DISPLAY_NAME } from "@/games/lights-off/display-name";
import type { LightsOffResult } from "@/games/lights-off/play/use-lights-off-play";
import { LIGHTS_OFF_SCORE_MAXIMUMS } from "@/games/lights-off/score";
import { getLightsOffScoreCriteria } from "@/games/lights-off/ui/result/LightsOffResultScreen/score-criteria";
import {
  LIGHTS_OFF_EXTRA_MARK_LABEL,
  LIGHTS_OFF_REMOVED_MARK_LABEL,
} from "@/games/lights-off/ui/score-vocabulary";
import type { GamePlayResultScreenProps } from "@/games/play";

type LightsOffResultScreenProps = GamePlayResultScreenProps<
  LightsOffDifficulty,
  LightsOffResult
>;

export function LightsOffResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: LightsOffResultScreenProps) {
  return (
    <GameResultScreen
      gameName={LIGHTS_OFF_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createCountMetric(
          LIGHTS_OFF_REMOVED_MARK_LABEL,
          result.removedMarkCount,
          "個",
          "removed-mark-count",
        ),
        createCountMetric(
          LIGHTS_OFF_EXTRA_MARK_LABEL,
          result.extraMarkCount,
          "個",
        ),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, LIGHTS_OFF_SCORE_MAXIMUMS),
        createSpeedFullScoreMetric(result.speedRule),
        createCountMetric(
          LIGHTS_OFF_REMOVED_MARK_LABEL,
          result.removedMarkCount,
          "個",
        ),
        createCountMetric(
          LIGHTS_OFF_EXTRA_MARK_LABEL,
          result.extraMarkCount,
          "個",
        ),
        createCountMetric("最少", result.workload.minimumPressCount, "マス"),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getLightsOffScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
