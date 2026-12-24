import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import type { Make24Result } from "@/games/make-24/play/use-make-24-play";
import { MAKE_24_SCORE_MAXIMUMS } from "@/games/make-24/score";
import { getMake24ScoreCriteria } from "@/games/make-24/ui/result/Make24ResultScreen/score-criteria";
import { MAKE_24_MISSED_TARGET_LABEL } from "@/games/make-24/ui/score-vocabulary";
import type { GamePlayResultScreenProps } from "@/games/play";

type Make24ResultScreenProps = GamePlayResultScreenProps<
  Make24Difficulty,
  Make24Result
>;

export function Make24ResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: Make24ResultScreenProps) {
  const missedTargetMetric = createCountMetric(
    MAKE_24_MISSED_TARGET_LABEL,
    result.missedTargetCount,
    "回",
  );
  return (
    <GameResultScreen
      gameName={MAKE_24_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      metrics={[createElapsedTimeMetric(result), missedTargetMetric]}
      score={result.score.total}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, MAKE_24_SCORE_MAXIMUMS),
        createSpeedFullScoreMetric(result.speedRule),
        missedTargetMetric,
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getMake24ScoreCriteria(result)}
      recordFeedback={recordFeedback}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
