import {
  createCountMetricPresentation,
  createPlayRecordDisplay,
  playScoreMetricPresentation,
  timeDeltaMetricPresentation,
} from "@/features/records/ui/play-record-display";
import { getDifficultyLabel, parseDifficultyLevel } from "@/games/difficulty";
import { shikakuPlayRecordDefinition } from "@/games/shikaku/play-record";
import { SHIKAKU_MISPLACED_RECTANGLE_LABEL } from "@/games/shikaku/ui/score-vocabulary";

export const shikakuPlayRecordDisplay = createPlayRecordDisplay({
  definition: shikakuPlayRecordDefinition,
  getComparisonLabel(comparisonKey: string) {
    const difficulty = parseDifficultyLevel(comparisonKey);
    return difficulty ? getDifficultyLabel(difficulty) : null;
  },
  metrics: {
    "play-score": playScoreMetricPresentation,
    "time-delta-ms": timeDeltaMetricPresentation,
    "misplaced-rectangle-count": createCountMetricPresentation(
      SHIKAKU_MISPLACED_RECTANGLE_LABEL,
      "回",
    ),
  },
});
