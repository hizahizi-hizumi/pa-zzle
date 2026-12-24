import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createSpeedFullScoreMetric,
  createTargetCountMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import type { KotobaAteResult } from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import {
  KOTOBA_ATE_SCORE_MAXIMUMS,
  KOTOBA_ATE_TARGET_GUESS_COUNT,
} from "@/games/kotoba-ate/score";
import { getKotobaAteScoreCriteria } from "@/games/kotoba-ate/ui/result/KotobaAteResultScreen/score-criteria";
import type { GamePlayResultScreenProps } from "@/games/play";

type KotobaAteResultScreenProps = GamePlayResultScreenProps<
  KotobaAteDifficulty,
  KotobaAteResult
>;

export function KotobaAteResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: KotobaAteResultScreenProps) {
  return (
    <GameResultScreen
      gameName={KOTOBA_ATE_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      metrics={[
        createTargetCountMetric({
          label: "入れた回数",
          count: result.guessCount,
          targetCount: KOTOBA_ATE_TARGET_GUESS_COUNT,
          unit: "回",
        }),
        createElapsedTimeMetric(result),
      ]}
      score={result.score.total}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, KOTOBA_ATE_SCORE_MAXIMUMS),
        createCountMetric("目安の回数", KOTOBA_ATE_TARGET_GUESS_COUNT, "回"),
        createSpeedFullScoreMetric(result.speedRule),
      ]}
      scoreCriteria={getKotobaAteScoreCriteria(result)}
      recordFeedback={recordFeedback}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
