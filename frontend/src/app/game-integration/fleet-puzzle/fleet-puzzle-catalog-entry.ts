import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedFleetPuzzleResult } from "@/app/game-integration/fleet-puzzle/RecordedFleetPuzzleResult";
import silhouette from "@/games/fleet-puzzle/assets/silhouette.svg?raw";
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
import { fleetPuzzleGameIdentity } from "@/games/fleet-puzzle/ui/fleet-puzzle-game-identity";
import { fleetPuzzlePlayRecordDisplay } from "@/games/fleet-puzzle/ui/play-record-display";
import {
  fleetPuzzleProblemFeatureAxisDisplays,
  formatFleetPuzzleProblemFeatures,
} from "@/games/fleet-puzzle/ui/problem-features";

export const fleetPuzzleCatalogEntry = createGameCatalogEntry({
  identity: fleetPuzzleGameIdentity,
  silhouette,
  searchWords: ["せんかんパズル", "船", "ふね"],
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
