import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import { FLEET_PUZZLE_DISPLAY_NAME } from "@/games/fleet-puzzle/display-name";
import type { FleetPuzzleResult } from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import { FLEET_PUZZLE_SCORE_MAXIMUMS } from "@/games/fleet-puzzle/score";
import { getFleetPuzzleScoreCriteria } from "@/games/fleet-puzzle/ui/result/FleetPuzzleResultScreen/score-criteria";
import { FLEET_PUZZLE_RETRACTED_SHIP_LABEL } from "@/games/fleet-puzzle/ui/score-vocabulary";
import type { GamePlayResultScreenProps } from "@/games/play";

type FleetPuzzleResultScreenProps = GamePlayResultScreenProps<
  FleetPuzzleDifficulty,
  FleetPuzzleResult
>;

function listScoreBreakdown(result: FleetPuzzleResult) {
  return [
    ...listScoreBreakdownMetrics(result.score, FLEET_PUZZLE_SCORE_MAXIMUMS),
    createSpeedFullScoreMetric(result.speedRule),
    createOperationCountMetric("undo", result.undoCount),
    createOperationCountMetric("restart", result.restartCount),
  ];
}

export function FleetPuzzleResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: FleetPuzzleResultScreenProps) {
  return (
    <GameResultScreen
      gameName={FLEET_PUZZLE_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      metrics={[
        createElapsedTimeMetric(result),
        createCountMetric(
          FLEET_PUZZLE_RETRACTED_SHIP_LABEL,
          result.retractedShipCount,
          "回",
          "retracted-ship-count",
        ),
      ]}
      score={result.score.total}
      scoreBreakdown={listScoreBreakdown(result)}
      scoreCriteria={getFleetPuzzleScoreCriteria(result)}
      recordFeedback={recordFeedback}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
