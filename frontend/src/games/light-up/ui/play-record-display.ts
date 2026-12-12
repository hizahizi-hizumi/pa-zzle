import {
  createCountMetricPresentation,
  createPlayRecordDisplay,
  playScoreMetricPresentation,
  timeDeltaMetricPresentation,
} from "@/features/records/ui/play-record-display";
import { getDifficultyLabel, parseDifficultyLevel } from "@/games/difficulty";
import { lightUpPlayRecordDefinition } from "@/games/light-up/play-record";
import { LIGHT_UP_REMOVED_BULB_LABEL } from "@/games/light-up/ui/score-vocabulary";

export const lightUpPlayRecordDisplay = createPlayRecordDisplay({
  definition: lightUpPlayRecordDefinition,
  getComparisonLabel(comparisonKey: string) {
    const difficulty = parseDifficultyLevel(comparisonKey);
    return difficulty ? getDifficultyLabel(difficulty) : null;
  },
  metrics: {
    "play-score": playScoreMetricPresentation,
    "time-delta-ms": timeDeltaMetricPresentation,
    "removed-bulb-count": createCountMetricPresentation(
      LIGHT_UP_REMOVED_BULB_LABEL,
      "個",
    ),
  },
});
