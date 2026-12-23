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
import type { ShikakuDifficulty } from "@/games/shikaku/difficulty";
import { SHIKAKU_DISPLAY_NAME } from "@/games/shikaku/display-name";
import type { ShikakuResult } from "@/games/shikaku/play/use-shikaku-play";
import { SHIKAKU_SCORE_MAXIMUMS } from "@/games/shikaku/score";
import { getShikakuScoreCriteria } from "@/games/shikaku/ui/result/ShikakuResultScreen/score-criteria";
import { SHIKAKU_MISPLACED_RECTANGLE_LABEL } from "@/games/shikaku/ui/score-vocabulary";

type ShikakuResultScreenProps = GamePlayResultScreenProps<
  ShikakuDifficulty,
  ShikakuResult
>;

export function ShikakuResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: ShikakuResultScreenProps) {
  return (
    <GameResultScreen
      gameName={SHIKAKU_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createCountMetric(
          SHIKAKU_MISPLACED_RECTANGLE_LABEL,
          result.misplacedRectangleCount,
          "回",
          "misplaced-rectangle-count",
        ),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, SHIKAKU_SCORE_MAXIMUMS),
        createSpeedFullScoreMetric(result.speedRule),
        createOperationCountMetric("undo", result.undoCount),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getShikakuScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
