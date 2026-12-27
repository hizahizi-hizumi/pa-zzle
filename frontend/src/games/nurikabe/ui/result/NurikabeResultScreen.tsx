import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createOperationCountMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { NurikabeDifficulty } from "@/games/nurikabe/difficulty";
import { NURIKABE_DISPLAY_NAME } from "@/games/nurikabe/display-name";
import type { NurikabeResult } from "@/games/nurikabe/play/use-nurikabe-play";
import { NURIKABE_SCORE_MAXIMUMS } from "@/games/nurikabe/score";
import { getNurikabeScoreCriteria } from "@/games/nurikabe/ui/result/NurikabeResultScreen/score-criteria";
import {
  NURIKABE_SEA_ERASURE_LABEL,
  NURIKABE_WORKLOAD_VOCABULARY,
} from "@/games/nurikabe/ui/score-vocabulary";
import type { GamePlayResultScreenProps } from "@/games/play";

type NurikabeResultScreenProps = GamePlayResultScreenProps<
  NurikabeDifficulty,
  NurikabeResult
>;

/** 自分の遊びの回数と読み違えないよう、問題の側の量だと名前で伝える。 */
function listWorkloadMetrics(workload: NurikabeResult["workload"]) {
  const { seaCellCount, roundCount, hardRoundCount } =
    NURIKABE_WORKLOAD_VOCABULARY;
  return (
    [
      [seaCellCount, workload.seaCellCount],
      [roundCount, workload.roundCount],
      [hardRoundCount, workload.hardRoundCount],
    ] as const
  ).map(([{ label, unit }, count]) =>
    createCountMetric(`この問題の${label}`, count, unit),
  );
}

export function NurikabeResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: NurikabeResultScreenProps) {
  return (
    <GameResultScreen
      gameName={NURIKABE_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      score={result.score.total}
      metrics={[
        createElapsedTimeMetric(result),
        createCountMetric(
          NURIKABE_SEA_ERASURE_LABEL,
          result.seaErasureCount,
          "マス",
          "sea-erasure-count",
        ),
      ]}
      recordFeedback={recordFeedback}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, NURIKABE_SCORE_MAXIMUMS),
        createOperationCountMetric("undo", result.undoCount),
        createOperationCountMetric("restart", result.restartCount),
        createSpeedFullScoreMetric(result.speedRule),
        ...listWorkloadMetrics(result.workload),
      ]}
      scoreCriteria={getNurikabeScoreCriteria(result)}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
