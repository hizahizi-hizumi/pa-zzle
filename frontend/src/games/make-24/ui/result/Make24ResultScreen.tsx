import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import type { Make24Result } from "@/games/make-24/play/use-make-24-play";
import { formatMake24Expression } from "@/games/make-24/puzzle/expression";
import { MAKE_24_SCORE_MAXIMUMS } from "@/games/make-24/score";
import { getMake24ScoreCriteria } from "@/games/make-24/ui/result/Make24ResultScreen/score-criteria";
import type { GamePlayResultScreenProps } from "@/games/play";

type Make24ResultScreenProps = GamePlayResultScreenProps<
  Make24Difficulty,
  Make24Result
>;

function listScoreBreakdown(result: Make24Result) {
  return [
    ...listScoreBreakdownMetrics(result.score, MAKE_24_SCORE_MAXIMUMS),
    createSpeedFullScoreMetric(result.speedRule),
    createOperationCountMetric("undo", result.undoCount),
    createOperationCountMetric("restart", result.restartCount),
  ];
}

export function Make24ResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: Make24ResultScreenProps) {
  return (
    <GameResultScreen
      gameName={MAKE_24_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      metrics={[
        createElapsedTimeMetric(result),
        { label: "作った式", value: formatMake24Expression(result.expression) },
      ]}
      score={result.score.total}
      scoreBreakdown={listScoreBreakdown(result)}
      scoreCriteria={getMake24ScoreCriteria(result)}
      recordFeedback={recordFeedback}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
