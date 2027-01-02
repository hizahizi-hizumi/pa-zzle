import { GameResultScreen } from "@/components/GameResultScreen";
import {
  createCountMetric,
  createElapsedTimeMetric,
  createSpeedFullScoreMetric,
  listScoreBreakdownMetrics,
} from "@/components/game-result-metrics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { GamePlayResultScreenProps } from "@/games/play";
import type { WadoKaichinDifficulty } from "@/games/wado-kaichin/difficulty";
import { WADO_KAICHIN_DISPLAY_NAME } from "@/games/wado-kaichin/display-name";
import type { WadoKaichinResult } from "@/games/wado-kaichin/play/use-wado-kaichin-play";
import { WADO_KAICHIN_SCORE_MAXIMUMS } from "@/games/wado-kaichin/score";
import { getWadoKaichinScoreCriteria } from "@/games/wado-kaichin/ui/result/WadoKaichinResultScreen/score-criteria";
import { WADO_KAICHIN_MISMATCHED_KANJI_LABEL } from "@/games/wado-kaichin/ui/score-vocabulary";

type WadoKaichinResultScreenProps = GamePlayResultScreenProps<
  WadoKaichinDifficulty,
  WadoKaichinResult
>;

export function WadoKaichinResultScreen({
  difficulty,
  result,
  recordFeedback,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onOpenDiagnostics,
}: WadoKaichinResultScreenProps) {
  const mismatchedKanjiMetric = createCountMetric(
    WADO_KAICHIN_MISMATCHED_KANJI_LABEL,
    result.mismatchedKanjiCount,
    "個",
  );
  return (
    <GameResultScreen
      gameName={WADO_KAICHIN_DISPLAY_NAME}
      difficultyLabel={getDifficultyLabel(difficulty)}
      metrics={[createElapsedTimeMetric(result), mismatchedKanjiMetric]}
      score={result.score.total}
      scoreBreakdown={[
        ...listScoreBreakdownMetrics(result.score, WADO_KAICHIN_SCORE_MAXIMUMS),
        createSpeedFullScoreMetric(result.speedRule),
        mismatchedKanjiMetric,
      ]}
      scoreCriteria={getWadoKaichinScoreCriteria(result)}
      recordFeedback={recordFeedback}
      onStartNewProblem={onStartNewProblem}
      onReplay={onReplay}
      onOpenGameHome={onOpenGameHome}
      onOpenDiagnostics={onOpenDiagnostics}
    />
  );
}
