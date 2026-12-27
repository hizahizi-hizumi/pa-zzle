import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedPackingPuzzleResult } from "@/app/game-integration/packing-puzzle/RecordedPackingPuzzleResult";
import silhouette from "@/games/packing-puzzle/assets/silhouette.svg?raw";
import {
  isPackingPuzzlePlayRecord,
  restorePackingPuzzleRecordedResult,
} from "@/games/packing-puzzle/play-record";
import {
  findPackingPuzzlePoolProblemFeatures,
  listPackingPuzzlePoolProblemIds,
  packingPuzzleProblemFeatureAxes,
} from "@/games/packing-puzzle/problem/problem-pool";
import { canSelectPackingPuzzleProblemById } from "@/games/packing-puzzle/problem-selection";
import { packingPuzzleGameIdentity } from "@/games/packing-puzzle/ui/packing-puzzle-game-identity";
import { packingPuzzlePlayRecordDisplay } from "@/games/packing-puzzle/ui/play-record-display";
import {
  formatPackingPuzzleProblemFeatures,
  packingPuzzleProblemFeatureAxisDisplays,
} from "@/games/packing-puzzle/ui/problem-features";

export const packingPuzzleCatalogEntry = createGameCatalogEntry({
  identity: packingPuzzleGameIdentity,
  silhouette,
  searchWords: ["つめこみパズル"],
  homePath: "/puzzles/packing-puzzle",
  playRecordDisplay: packingPuzzlePlayRecordDisplay,
  isPlayRecord: isPackingPuzzlePlayRecord,
  canSelectProblemById: canSelectPackingPuzzleProblemById,
  restoreRecordedResult: restorePackingPuzzleRecordedResult,
  RecordedResult: RecordedPackingPuzzleResult,
  listPoolProblemIds: listPackingPuzzlePoolProblemIds,
  findPoolProblemFeatures: findPackingPuzzlePoolProblemFeatures,
  formatProblemFeatures: formatPackingPuzzleProblemFeatures,
  problemFeatureAxes: packingPuzzleProblemFeatureAxes,
  problemFeatureAxisDisplays: packingPuzzleProblemFeatureAxisDisplays,
});
