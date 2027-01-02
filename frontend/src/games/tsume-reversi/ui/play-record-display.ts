import {
  createCountMetricPresentation,
  createPlayRecordDisplay,
  playScoreMetricPresentation,
  timeDeltaMetricPresentation,
} from "@/features/records/ui/play-record-display";
import { getDifficultyLabel, parseDifficultyLevel } from "@/games/difficulty";
import { tsumeReversiPlayRecordDefinition } from "@/games/tsume-reversi/play-record";

export const tsumeReversiPlayRecordDisplay = createPlayRecordDisplay({
  definition: tsumeReversiPlayRecordDefinition,
  getComparisonLabel(comparisonKey: string) {
    const difficulty = parseDifficultyLevel(comparisonKey);
    return difficulty ? getDifficultyLabel(difficulty) : null;
  },
  metrics: {
    "play-score": playScoreMetricPresentation,
    "time-delta-ms": timeDeltaMetricPresentation,
    "wrong-move-count": createCountMetricPresentation("はずれの手", "回"),
  },
});
