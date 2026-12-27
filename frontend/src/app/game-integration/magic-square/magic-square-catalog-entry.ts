import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedMagicSquareResult } from "@/app/game-integration/magic-square/RecordedMagicSquareResult";
import { MAGIC_SQUARE_DISPLAY_NAME } from "@/games/magic-square/display-name";
import {
  isMagicSquarePlayRecord,
  restoreMagicSquareRecordedResult,
} from "@/games/magic-square/play-record";
import {
  findMagicSquarePoolProblemFeatures,
  listMagicSquarePoolProblemIds,
  magicSquareProblemFeatureAxes,
} from "@/games/magic-square/problem/problem-pool";
import { canSelectMagicSquareProblemById } from "@/games/magic-square/problem-selection";
import { magicSquarePictogram } from "@/games/magic-square/ui/magic-square-pictogram";
import { magicSquarePlayRecordDisplay } from "@/games/magic-square/ui/play-record-display";
import {
  formatMagicSquareProblemFeatures,
  magicSquareProblemFeatureAxisDisplays,
} from "@/games/magic-square/ui/problem-features";

export const magicSquareCatalogEntry = createGameCatalogEntry({
  name: MAGIC_SQUARE_DISPLAY_NAME,
  pictogram: magicSquarePictogram,
  homePath: "/puzzles/magic-square",
  playRecordDisplay: magicSquarePlayRecordDisplay,
  isPlayRecord: isMagicSquarePlayRecord,
  canSelectProblemById: canSelectMagicSquareProblemById,
  restoreRecordedResult: restoreMagicSquareRecordedResult,
  RecordedResult: RecordedMagicSquareResult,
  listPoolProblemIds: listMagicSquarePoolProblemIds,
  findPoolProblemFeatures: findMagicSquarePoolProblemFeatures,
  formatProblemFeatures: formatMagicSquareProblemFeatures,
  problemFeatureAxes: magicSquareProblemFeatureAxes,
  problemFeatureAxisDisplays: magicSquareProblemFeatureAxisDisplays,
});
