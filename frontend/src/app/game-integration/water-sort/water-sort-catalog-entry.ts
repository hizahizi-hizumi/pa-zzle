import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedWaterSortResult } from "@/app/game-integration/water-sort/RecordedWaterSortResult";
import { WATER_SORT_DISPLAY_NAME } from "@/games/water-sort/display-name";
import {
  isWaterSortPlayRecord,
  restoreWaterSortRecordedResult,
} from "@/games/water-sort/play-record";
import {
  findWaterSortPoolProblemFeatures,
  listWaterSortPoolProblemIds,
  waterSortProblemFeatureAxes,
} from "@/games/water-sort/problem/problem-pool";
import { canSelectWaterSortProblemById } from "@/games/water-sort/problem-selection";
import { waterSortPlayRecordDisplay } from "@/games/water-sort/ui/play-record-display";
import {
  formatWaterSortProblemFeatures,
  waterSortProblemFeatureAxisDisplays,
} from "@/games/water-sort/ui/problem-features";
import { waterSortPictogram } from "@/games/water-sort/ui/water-sort-pictogram";

export const waterSortCatalogEntry = createGameCatalogEntry({
  name: WATER_SORT_DISPLAY_NAME,
  pictogram: waterSortPictogram,
  homePath: "/puzzles/water-sort",
  playRecordDisplay: waterSortPlayRecordDisplay,
  isPlayRecord: isWaterSortPlayRecord,
  canSelectProblemById: canSelectWaterSortProblemById,
  restoreRecordedResult: restoreWaterSortRecordedResult,
  RecordedResult: RecordedWaterSortResult,
  listPoolProblemIds: listWaterSortPoolProblemIds,
  findPoolProblemFeatures: findWaterSortPoolProblemFeatures,
  formatProblemFeatures: formatWaterSortProblemFeatures,
  problemFeatureAxes: waterSortProblemFeatureAxes,
  problemFeatureAxisDisplays: waterSortProblemFeatureAxisDisplays,
});
