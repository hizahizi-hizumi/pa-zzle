import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { PackingPuzzleDifficulty } from "@/games/packing-puzzle/difficulty";
import { PACKING_PUZZLE_DISPLAY_NAME } from "@/games/packing-puzzle/display-name";
import type { PackingPuzzleResult } from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import { PACKING_PUZZLE_SCORE_MAXIMUMS } from "@/games/packing-puzzle/score";
import { getPackingPuzzleScoreCriteria } from "@/games/packing-puzzle/ui/result/PackingPuzzleResultScreen/score-criteria";
import type { GamePlayResultScreenProps } from "@/games/play";

type PackingPuzzleResultScreenProps = GamePlayResultScreenProps<
  PackingPuzzleDifficulty,
  PackingPuzzleResult
>;

export function PackingPuzzleResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: PackingPuzzleResultScreenProps) {
  return (
    <GameResultScreen
      gameName={PACKING_PUZZLE_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createSpeedFullScoreMetric(result.speedRule),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(
          result.score,
          PACKING_PUZZLE_SCORE_MAXIMUMS,
        ),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getPackingPuzzleScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
