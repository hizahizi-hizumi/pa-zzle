import {
  createCountMetricPresentation,
  createPlayRecordDisplay,
  playScoreMetricPresentation,
  timeDeltaMetricPresentation,
} from "@/features/records/ui/play-record-display";
import { getDifficultyLabel, parseDifficultyLevel } from "@/games/difficulty";
import { tentsPlayRecordDefinition } from "@/games/tents/play-record";
import { TENTS_REMOVED_TENT_LABEL } from "@/games/tents/ui/score-vocabulary";

export const tentsPlayRecordDisplay = createPlayRecordDisplay({
  definition: tentsPlayRecordDefinition,
  getComparisonLabel(comparisonKey: string) {
    const difficulty = parseDifficultyLevel(comparisonKey);
    return difficulty ? getDifficultyLabel(difficulty) : null;
  },
  metrics: {
    "play-score": playScoreMetricPresentation,
    "time-delta-ms": timeDeltaMetricPresentation,
    "removed-tent-count": createCountMetricPresentation(
      TENTS_REMOVED_TENT_LABEL,
      "個",
    ),
  },
});
