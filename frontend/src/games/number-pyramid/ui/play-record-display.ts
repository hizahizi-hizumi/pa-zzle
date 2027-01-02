import {
  createCountMetricPresentation,
  createPlayRecordDisplay,
  playScoreMetricPresentation,
  timeDeltaMetricPresentation,
} from "@/features/records/ui/play-record-display";
import { getDifficultyLabel, parseDifficultyLevel } from "@/games/difficulty";
import { numberPyramidPlayRecordDefinition } from "@/games/number-pyramid/play-record";
import { NUMBER_PYRAMID_CORRECTION_LABEL } from "@/games/number-pyramid/ui/score-vocabulary";

export const numberPyramidPlayRecordDisplay = createPlayRecordDisplay({
  definition: numberPyramidPlayRecordDefinition,
  getComparisonLabel(comparisonKey: string) {
    const difficulty = parseDifficultyLevel(comparisonKey);
    return difficulty ? getDifficultyLabel(difficulty) : null;
  },
  metrics: {
    "play-score": playScoreMetricPresentation,
    "time-delta-ms": timeDeltaMetricPresentation,
    "correction-count": createCountMetricPresentation(
      NUMBER_PYRAMID_CORRECTION_LABEL,
      "回",
    ),
  },
});
