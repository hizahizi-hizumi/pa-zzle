import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { GamePlayResultScreenProps } from "@/games/play";
import type { TangramDifficulty } from "@/games/tangram/difficulty";
import { TANGRAM_DISPLAY_NAME } from "@/games/tangram/display-name";
import type { TangramResult } from "@/games/tangram/play/use-tangram-play";
import { TANGRAM_SCORE_MAXIMUMS } from "@/games/tangram/score";
import { getTangramScoreCriteria } from "@/games/tangram/ui/result/TangramResultScreen/score-criteria";

type TangramResultScreenProps = GamePlayResultScreenProps<
  TangramDifficulty,
  TangramResult
>;

export function TangramResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: TangramResultScreenProps) {
  return (
    <GameResultScreen
      gameName={TANGRAM_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createSpeedFullScoreMetric(result.speedRule),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, TANGRAM_SCORE_MAXIMUMS),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getTangramScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
