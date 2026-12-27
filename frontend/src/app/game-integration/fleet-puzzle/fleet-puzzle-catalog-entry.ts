import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedFleetPuzzleResult } from "@/app/game-integration/fleet-puzzle/RecordedFleetPuzzleResult";
import { FLEET_PUZZLE_DISPLAY_NAME } from "@/games/fleet-puzzle/display-name";
import {
  isFleetPuzzlePlayRecord,
  restoreFleetPuzzleRecordedResult,
} from "@/games/fleet-puzzle/play-record";
import {
  findFleetPuzzlePoolProblemFeatures,
  fleetPuzzleProblemFeatureAxes,
  listFleetPuzzlePoolProblemIds,
} from "@/games/fleet-puzzle/problem/problem-pool";
import { canSelectFleetPuzzleProblemById } from "@/games/fleet-puzzle/problem-selection";
import { fleetPuzzlePictogram } from "@/games/fleet-puzzle/ui/fleet-puzzle-pictogram";
import { fleetPuzzlePlayRecordDisplay } from "@/games/fleet-puzzle/ui/play-record-display";
import {
  fleetPuzzleProblemFeatureAxisDisplays,
  formatFleetPuzzleProblemFeatures,
} from "@/games/fleet-puzzle/ui/problem-features";

export const fleetPuzzleCatalogEntry = createGameCatalogEntry({
  name: FLEET_PUZZLE_DISPLAY_NAME,
  pictogram: fleetPuzzlePictogram,
  homePath: "/puzzles/fleet-puzzle",
  playRecordDisplay: fleetPuzzlePlayRecordDisplay,
  isPlayRecord: isFleetPuzzlePlayRecord,
  canSelectProblemById: canSelectFleetPuzzleProblemById,
  restoreRecordedResult: restoreFleetPuzzleRecordedResult,
  RecordedResult: RecordedFleetPuzzleResult,
  listPoolProblemIds: listFleetPuzzlePoolProblemIds,
  findPoolProblemFeatures: findFleetPuzzlePoolProblemFeatures,
  formatProblemFeatures: formatFleetPuzzleProblemFeatures,
  problemFeatureAxes: fleetPuzzleProblemFeatureAxes,
  problemFeatureAxisDisplays: fleetPuzzleProblemFeatureAxisDisplays,
});
