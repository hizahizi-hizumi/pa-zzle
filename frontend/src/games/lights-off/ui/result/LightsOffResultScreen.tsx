import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createMoveCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import { LIGHTS_OFF_DISPLAY_NAME } from "@/games/lights-off/display-name";
import type { LightsOffResult } from "@/games/lights-off/play/use-lights-off-play";
import { LIGHTS_OFF_SCORE_MAXIMUMS } from "@/games/lights-off/score";
import { getLightsOffScoreCriteria } from "@/games/lights-off/ui/result/LightsOffResultScreen/score-criteria";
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
      metrics={[createElapsedTimeMetric(result), createMoveCountMetric(result)]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, LIGHTS_OFF_SCORE_MAXIMUMS),
        createSpeedFullScoreMetric(result.speedRule),
        createCountMetric("手数", result.moveCount, "手"),
        createCountMetric("最短手数", result.workload.minimumPressCount, "手"),
      ]}
      scoreCriteria={getLightsOffScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
