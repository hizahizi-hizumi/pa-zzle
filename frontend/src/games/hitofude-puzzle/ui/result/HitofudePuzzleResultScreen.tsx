import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { HitofudePuzzleDifficulty } from "@/games/hitofude-puzzle/difficulty";
import { HITOFUDE_PUZZLE_DISPLAY_NAME } from "@/games/hitofude-puzzle/display-name";
import type { HitofudePuzzleResult } from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import { HITOFUDE_PUZZLE_SCORE_MAXIMUMS } from "@/games/hitofude-puzzle/score";
import { getHitofudePuzzleScoreCriteria } from "@/games/hitofude-puzzle/ui/result/HitofudePuzzleResultScreen/score-criteria";
import type { GamePlayResultScreenProps } from "@/games/play";

type HitofudePuzzleResultScreenProps = GamePlayResultScreenProps<
  HitofudePuzzleDifficulty,
  HitofudePuzzleResult
>;

function listScoreBreakdown(result: HitofudePuzzleResult) {
  return [
    ...listScoreBreakdownMetrics(result.score, HITOFUDE_PUZZLE_SCORE_MAXIMUMS),
    createOperationCountMetric("undo", result.undoCount),
    createOperationCountMetric("restart", result.restartCount),
    createSpeedFullScoreMetric(result.speedRule),
  ];
}

export function HitofudePuzzleResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: HitofudePuzzleResultScreenProps) {
  return (
    <GameResultScreen
      gameName={HITOFUDE_PUZZLE_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      metrics={[
        createElapsedTimeMetric(result),
        createCountMetric(
          "引き直し",
          result.backtrackCount,
          "回",
          "backtrack-count",
        ),
      ]}
      score={result.score.total}
      scoreBreakdown={listScoreBreakdown(result)}
      scoreCriteria={getHitofudePuzzleScoreCriteria(result)}
      recordFeedback={recordFeedback}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
