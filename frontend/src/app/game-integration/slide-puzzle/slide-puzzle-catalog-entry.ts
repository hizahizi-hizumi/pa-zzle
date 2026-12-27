import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedSlidePuzzleResult } from "@/app/game-integration/slide-puzzle/RecordedSlidePuzzleResult";
import { SLIDE_PUZZLE_DISPLAY_NAME } from "@/games/slide-puzzle/display-name";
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
import { slidePuzzlePictogram } from "@/games/slide-puzzle/ui/slide-puzzle-pictogram";

export const slidePuzzleCatalogEntry = createGameCatalogEntry({
  name: SLIDE_PUZZLE_DISPLAY_NAME,
  pictogram: slidePuzzlePictogram,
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
