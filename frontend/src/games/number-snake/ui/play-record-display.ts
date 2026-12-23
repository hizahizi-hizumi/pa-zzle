import {
  createCountMetricPresentation,
  createPlayRecordDisplay,
  playScoreMetricPresentation,
  timeDeltaMetricPresentation,
} from "@/features/records/ui/play-record-display";
import { getDifficultyLabel, parseDifficultyLevel } from "@/games/difficulty";
import { numberSnakePlayRecordDefinition } from "@/games/number-snake/play-record";
import { NUMBER_SNAKE_WITHDRAWAL_LABEL } from "@/games/number-snake/ui/score-vocabulary";

export const numberSnakePlayRecordDisplay = createPlayRecordDisplay({
  definition: numberSnakePlayRecordDefinition,
  getComparisonLabel(comparisonKey: string) {
    const difficulty = parseDifficultyLevel(comparisonKey);
    return difficulty ? getDifficultyLabel(difficulty) : null;
  },
  metrics: {
    "play-score": playScoreMetricPresentation,
    "time-delta-ms": timeDeltaMetricPresentation,
    "withdrawal-count": createCountMetricPresentation(
      NUMBER_SNAKE_WITHDRAWAL_LABEL,
      "回",
    ),
  },
});
