import {
  createCountMetricPresentation,
  createPlayRecordDisplay,
  playScoreMetricPresentation,
  timeDeltaMetricPresentation,
} from "@/features/records/ui/play-record-display";
import { getDifficultyLabel, parseDifficultyLevel } from "@/games/difficulty";
import { lineConnectPlayRecordDefinition } from "@/games/line-connect/play-record";
import { LINE_CONNECT_REROUTE_LABEL } from "@/games/line-connect/ui/score-vocabulary";

export const lineConnectPlayRecordDisplay = createPlayRecordDisplay({
  definition: lineConnectPlayRecordDefinition,
  getComparisonLabel(comparisonKey: string) {
    const difficulty = parseDifficultyLevel(comparisonKey);
    return difficulty ? getDifficultyLabel(difficulty) : null;
  },
  metrics: {
    "play-score": playScoreMetricPresentation,
    "time-delta-ms": timeDeltaMetricPresentation,
    "reroute-count": createCountMetricPresentation(
      LINE_CONNECT_REROUTE_LABEL,
      "回",
    ),
  },
});
