import { RecordedFleetPuzzleResult } from "@/app/game-integration/fleet-puzzle/RecordedFleetPuzzleResult";
import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { parseDifficultyLevel } from "@/games/difficulty";
import pictogramSvg from "@/games/fleet-puzzle/assets/pictogram.svg?raw";
import pictogramShowcaseSvg from "@/games/fleet-puzzle/assets/pictogram-showcase.svg?raw";
import { FLEET_PUZZLE_DISPLAY_NAME } from "@/games/fleet-puzzle/display-name";
import {
  fleetPuzzlePlayRecordDefinition,
  isFleetPuzzlePlayRecord,
  restoreFleetPuzzleRecordedResult,
} from "@/games/fleet-puzzle/play-record";
import {
  findFleetPuzzlePoolProblemFeatures,
  fleetPuzzleProblemFeatureAxes,
  listFleetPuzzlePoolProblemIds,
} from "@/games/fleet-puzzle/problem/problem-pool";
import { canSelectFleetPuzzleProblemById } from "@/games/fleet-puzzle/problem-selection";
import { fleetPuzzlePlayRecordDisplay } from "@/games/fleet-puzzle/ui/play-record-display";
import {
  fleetPuzzleProblemFeatureAxisDisplays,
  formatFleetPuzzleProblemFeatures,
} from "@/games/fleet-puzzle/ui/problem-features";

export const fleetPuzzleCatalogEntry = {
  id: fleetPuzzlePlayRecordDefinition.gameId,
  name: FLEET_PUZZLE_DISPLAY_NAME,
  pictogramSvg,
  pictogramShowcaseSvg,
  homePath: "/puzzles/fleet-puzzle",
  playPath: "/puzzles/fleet-puzzle/play/:problemId",
  playRecordDisplay: fleetPuzzlePlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isFleetPuzzlePlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectFleetPuzzleProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectFleetPuzzleProblemById,
    );
  },
  listPoolProblemIds: listFleetPuzzlePoolProblemIds,
  hasRecordResult(record) {
    return restoreFleetPuzzleRecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restoreFleetPuzzleRecordedResult(record);
    return recorded ? (
      <RecordedFleetPuzzleResult {...recorded} {...context} />
    ) : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findFleetPuzzlePoolProblemFeatures(difficulty, problemId);
    return features ? formatFleetPuzzleProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findFleetPuzzlePoolProblemFeatures,
    fleetPuzzleProblemFeatureAxes,
    fleetPuzzleProblemFeatureAxisDisplays,
  ),
} satisfies GameCatalogEntry;
