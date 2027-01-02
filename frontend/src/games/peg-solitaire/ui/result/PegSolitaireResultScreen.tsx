import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { PegSolitaireDifficulty } from "@/games/peg-solitaire/difficulty";
import { PEG_SOLITAIRE_DISPLAY_NAME } from "@/games/peg-solitaire/display-name";
import type { PegSolitaireResult } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import { PEG_SOLITAIRE_SCORE_MAXIMUMS } from "@/games/peg-solitaire/score";
import { getPegSolitaireScoreCriteria } from "@/games/peg-solitaire/ui/result/PegSolitaireResultScreen/score-criteria";
import { PEG_SOLITAIRE_RETRACTED_JUMP_LABEL } from "@/games/peg-solitaire/ui/score-vocabulary";
import type { GamePlayResultScreenProps } from "@/games/play";

type PegSolitaireResultScreenProps = GamePlayResultScreenProps<
  PegSolitaireDifficulty,
  PegSolitaireResult
>;

export function PegSolitaireResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: PegSolitaireResultScreenProps) {
  return (
    <GameResultScreen
      gameName={PEG_SOLITAIRE_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createCountMetric(
          PEG_SOLITAIRE_RETRACTED_JUMP_LABEL,
          result.retractedJumpCount,
          "手",
        ),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(
          result.score,
          PEG_SOLITAIRE_SCORE_MAXIMUMS,
        ),
        createSpeedFullScoreMetric(result.speedRule),
        createOperationCountMetric("undo", result.undoCount),
        createOperationCountMetric("restart", result.restartCount),
      ]}
      scoreCriteria={getPegSolitaireScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
