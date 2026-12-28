import {
  createCountMetricPresentation,
  createPlayRecordDisplay,
  playScoreMetricPresentation,
  timeDeltaMetricPresentation,
} from "@/features/records/ui/play-record-display";
import { getDifficultyLabel, parseDifficultyLevel } from "@/games/difficulty";
import { lightsOffPlayRecordDefinition } from "@/games/lights-off/play-record";
import { LIGHTS_OFF_REMOVED_MARK_LABEL } from "@/games/lights-off/ui/score-vocabulary";

export const lightsOffPlayRecordDisplay = createPlayRecordDisplay({
  definition: lightsOffPlayRecordDefinition,
  getComparisonLabel(comparisonKey: string) {
    const difficulty = parseDifficultyLevel(comparisonKey);
    return difficulty ? getDifficultyLabel(difficulty) : null;
  },
  metrics: {
    "play-score": playScoreMetricPresentation,
    "time-delta-ms": timeDeltaMetricPresentation,
    "removed-mark-count": createCountMetricPresentation(
      LIGHTS_OFF_REMOVED_MARK_LABEL,
      "個",
    ),
  },
});
