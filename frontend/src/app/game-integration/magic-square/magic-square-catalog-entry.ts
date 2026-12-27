import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedMagicSquareResult } from "@/app/game-integration/magic-square/RecordedMagicSquareResult";
import silhouette from "@/games/magic-square/assets/silhouette.svg?raw";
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
import { magicSquareGameIdentity } from "@/games/magic-square/ui/magic-square-game-identity";
import { magicSquarePlayRecordDisplay } from "@/games/magic-square/ui/play-record-display";
import {
  formatMagicSquareProblemFeatures,
  magicSquareProblemFeatureAxisDisplays,
} from "@/games/magic-square/ui/problem-features";

export const magicSquareCatalogEntry = createGameCatalogEntry({
  identity: magicSquareGameIdentity,
  silhouette,
  searchWords: ["まほうじん", "数字", "すうじ"],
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
