import {
  createCountMetricPresentation,
  createPlayRecordDisplay,
  playScoreMetricPresentation,
  timeDeltaMetricPresentation,
} from "@/features/records/ui/play-record-display";
import { getDifficultyLabel, parseDifficultyLevel } from "@/games/difficulty";
import { skyscrapersPlayRecordDefinition } from "@/games/skyscrapers/play-record";
import {
  SKYSCRAPERS_RETRACTION_LABEL,
  SKYSCRAPERS_RETRACTION_UNIT,
} from "@/games/skyscrapers/ui/score-vocabulary";

export const skyscrapersPlayRecordDisplay = createPlayRecordDisplay({
  definition: skyscrapersPlayRecordDefinition,
  getComparisonLabel(comparisonKey: string) {
    const difficulty = parseDifficultyLevel(comparisonKey);
    return difficulty ? getDifficultyLabel(difficulty) : null;
  },
  metrics: {
    "play-score": playScoreMetricPresentation,
    "time-delta-ms": timeDeltaMetricPresentation,
    "retraction-count": createCountMetricPresentation(
      SKYSCRAPERS_RETRACTION_LABEL,
      SKYSCRAPERS_RETRACTION_UNIT,
    ),
  },
});
