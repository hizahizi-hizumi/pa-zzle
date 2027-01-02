import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedPipePuzzleResult } from "@/app/game-integration/pipe-puzzle/RecordedPipePuzzleResult";
import silhouette from "@/games/pipe-puzzle/assets/silhouette.svg?raw";
import {
  isPipePuzzlePlayRecord,
  restorePipePuzzleRecordedResult,
} from "@/games/pipe-puzzle/play-record";
import {
  findPipePuzzlePoolProblemFeatures,
  listPipePuzzlePoolProblemIds,
  pipePuzzleProblemFeatureAxes,
} from "@/games/pipe-puzzle/problem/problem-pool";
import { canSelectPipePuzzleProblemById } from "@/games/pipe-puzzle/problem-selection";
import { pipePuzzleGameIdentity } from "@/games/pipe-puzzle/ui/pipe-puzzle-game-identity";
import { pipePuzzlePlayRecordDisplay } from "@/games/pipe-puzzle/ui/play-record-display";
import {
  formatPipePuzzleProblemFeatures,
  pipePuzzleProblemFeatureAxisDisplays,
} from "@/games/pipe-puzzle/ui/problem-features";

export const pipePuzzleCatalogEntry = createGameCatalogEntry({
  identity: pipePuzzleGameIdentity,
  silhouette,
  searchWords: ["水道管", "すいどうかん", "配管", "はいかん"],
  homePath: "/puzzles/pipe-puzzle",
  playRecordDisplay: pipePuzzlePlayRecordDisplay,
  isPlayRecord: isPipePuzzlePlayRecord,
  canSelectProblemById: canSelectPipePuzzleProblemById,
  restoreRecordedResult: restorePipePuzzleRecordedResult,
  RecordedResult: RecordedPipePuzzleResult,
  listPoolProblemIds: listPipePuzzlePoolProblemIds,
  findPoolProblemFeatures: findPipePuzzlePoolProblemFeatures,
  formatProblemFeatures: formatPipePuzzleProblemFeatures,
  problemFeatureAxes: pipePuzzleProblemFeatureAxes,
  problemFeatureAxisDisplays: pipePuzzleProblemFeatureAxisDisplays,
});
