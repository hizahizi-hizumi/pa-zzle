import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { MatchstickDifficulty } from "@/games/matchstick/difficulty";
import { MATCHSTICK_DISPLAY_NAME } from "@/games/matchstick/display-name";
import type { MatchstickResult } from "@/games/matchstick/play/use-matchstick-play";
import { MATCHSTICK_SCORE_MAXIMUMS } from "@/games/matchstick/score";
import { getMatchstickScoreCriteria } from "@/games/matchstick/ui/result/MatchstickResultScreen/score-criteria";
import type { GamePlayResultScreenProps } from "@/games/play";

type MatchstickResultScreenProps = GamePlayResultScreenProps<
  MatchstickDifficulty,
  MatchstickResult
>;

export function MatchstickResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: MatchstickResultScreenProps) {
  return (
    <GameResultScreen
      gameName={MATCHSTICK_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createCountMetric(
          "ミス",
          result.missedPlacementCount,
          "回",
          "missed-placement-count",
        ),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, MATCHSTICK_SCORE_MAXIMUMS),
        createSpeedFullScoreMetric(result.speedRule),
      ]}
      scoreCriteria={getMatchstickScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
