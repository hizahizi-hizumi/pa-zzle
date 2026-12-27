import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedWaterSortResult } from "@/app/game-integration/water-sort/RecordedWaterSortResult";
import silhouette from "@/games/water-sort/assets/silhouette.svg?raw";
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
import { waterSortGameIdentity } from "@/games/water-sort/ui/water-sort-game-identity";

export const waterSortCatalogEntry = createGameCatalogEntry({
  identity: waterSortGameIdentity,
  silhouette,
  searchWords: ["水", "みず", "色分け", "いろわけ"],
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
