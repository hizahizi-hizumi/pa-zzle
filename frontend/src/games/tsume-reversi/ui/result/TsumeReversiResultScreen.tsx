import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { GamePlayResultScreenProps } from "@/games/play";
import type { TsumeReversiDifficulty } from "@/games/tsume-reversi/difficulty";
import { TSUME_REVERSI_DISPLAY_NAME } from "@/games/tsume-reversi/display-name";
import type { TsumeReversiResult } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import { TSUME_REVERSI_SCORE_MAXIMUMS } from "@/games/tsume-reversi/score";
import { getTsumeReversiScoreCriteria } from "@/games/tsume-reversi/ui/result/TsumeReversiResultScreen/score-criteria";

type TsumeReversiResultScreenProps = GamePlayResultScreenProps<
  TsumeReversiDifficulty,
  TsumeReversiResult
>;

export function TsumeReversiResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: TsumeReversiResultScreenProps) {
  return (
    <GameResultScreen
      gameName={TSUME_REVERSI_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createCountMetric(
          "はずれの手",
          result.wrongMoveCount,
          "回",
          "wrong-move-count",
        ),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(
          result.score,
          TSUME_REVERSI_SCORE_MAXIMUMS,
        ),
        createSpeedFullScoreMetric(result.speedRule),
      ]}
      scoreCriteria={getTsumeReversiScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
