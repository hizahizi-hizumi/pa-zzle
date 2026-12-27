import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { LightUpDifficulty } from "@/games/light-up/difficulty";
import { LIGHT_UP_DISPLAY_NAME } from "@/games/light-up/display-name";
import type { LightUpResult } from "@/games/light-up/play/use-light-up-play";
import { LIGHT_UP_SCORE_MAXIMUMS } from "@/games/light-up/score";
import { getLightUpScoreCriteria } from "@/games/light-up/ui/result/LightUpResultScreen/score-criteria";
import { LIGHT_UP_REMOVED_BULB_LABEL } from "@/games/light-up/ui/score-vocabulary";
import type { GamePlayResultScreenProps } from "@/games/play";

type LightUpResultScreenProps = GamePlayResultScreenProps<
  LightUpDifficulty,
  LightUpResult
>;

export function LightUpResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: LightUpResultScreenProps) {
  return (
    <GameResultScreen
      gameName={LIGHT_UP_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createCountMetric(
          LIGHT_UP_REMOVED_BULB_LABEL,
          result.removedBulbCount,
          "台",
          "removed-bulb-count",
        ),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, LIGHT_UP_SCORE_MAXIMUMS),
        createSpeedFullScoreMetric(result.speedRule),
        createOperationCountMetric("undo", result.undoCount),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getLightUpScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
