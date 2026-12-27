import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedSlidePuzzleResult } from "@/app/game-integration/slide-puzzle/RecordedSlidePuzzleResult";
import silhouette from "@/games/slide-puzzle/assets/silhouette.svg?raw";
import {
  isSlidePuzzlePlayRecord,
  restoreSlidePuzzleRecordedResult,
} from "@/games/slide-puzzle/play-record";
import {
  findSlidePuzzlePoolProblemFeatures,
  listSlidePuzzlePoolProblemIds,
  slidePuzzleProblemFeatureAxes,
} from "@/games/slide-puzzle/problem/problem-pool";
import { canSelectSlidePuzzleProblemById } from "@/games/slide-puzzle/problem-selection";
import { slidePuzzlePlayRecordDisplay } from "@/games/slide-puzzle/ui/play-record-display";
import {
  formatSlidePuzzleProblemFeatures,
  slidePuzzleProblemFeatureAxisDisplays,
} from "@/games/slide-puzzle/ui/problem-features";
import { slidePuzzleGameIdentity } from "@/games/slide-puzzle/ui/slide-puzzle-game-identity";

export const slidePuzzleCatalogEntry = createGameCatalogEntry({
  identity: slidePuzzleGameIdentity,
  silhouette,
  searchWords: ["15パズル"],
  homePath: "/puzzles/slide-puzzle",
  playRecordDisplay: slidePuzzlePlayRecordDisplay,
  isPlayRecord: isSlidePuzzlePlayRecord,
  canSelectProblemById: canSelectSlidePuzzleProblemById,
  restoreRecordedResult: restoreSlidePuzzleRecordedResult,
  RecordedResult: RecordedSlidePuzzleResult,
  listPoolProblemIds: listSlidePuzzlePoolProblemIds,
  findPoolProblemFeatures: findSlidePuzzlePoolProblemFeatures,
  formatProblemFeatures: formatSlidePuzzleProblemFeatures,
  problemFeatureAxes: slidePuzzleProblemFeatureAxes,
  problemFeatureAxisDisplays: slidePuzzleProblemFeatureAxisDisplays,
});
