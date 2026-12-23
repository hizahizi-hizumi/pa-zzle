import {
  createCountMetricPresentation,
  createPlayRecordDisplay,
  playScoreMetricPresentation,
  timeDeltaMetricPresentation,
} from "@/features/records/ui/play-record-display";
import { getDifficultyLabel, parseDifficultyLevel } from "@/games/difficulty";
import { fleetPuzzlePlayRecordDefinition } from "@/games/fleet-puzzle/play-record";
import { FLEET_PUZZLE_RETRACTED_SHIP_LABEL } from "@/games/fleet-puzzle/ui/score-vocabulary";

export const fleetPuzzlePlayRecordDisplay = createPlayRecordDisplay({
  definition: fleetPuzzlePlayRecordDefinition,
  getComparisonLabel(comparisonKey: string) {
    const difficulty = parseDifficultyLevel(comparisonKey);
    return difficulty ? getDifficultyLabel(difficulty) : null;
  },
  metrics: {
    "play-score": playScoreMetricPresentation,
    "time-delta-ms": timeDeltaMetricPresentation,
    "retracted-ship-count": createCountMetricPresentation(
      FLEET_PUZZLE_RETRACTED_SHIP_LABEL,
      "回",
    ),
  },
});
