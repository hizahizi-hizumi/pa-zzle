import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedTentsResult } from "@/app/game-integration/tents/RecordedTentsResult";
import silhouette from "@/games/tents/assets/silhouette.svg?raw";
import {
  isTentsPlayRecord,
  restoreTentsRecordedResult,
} from "@/games/tents/play-record";
import {
  findTentsPoolProblemFeatures,
  listTentsPoolProblemIds,
  tentsProblemFeatureAxes,
} from "@/games/tents/problem/problem-pool";
import { canSelectTentsProblemById } from "@/games/tents/problem-selection";
import { tentsPlayRecordDisplay } from "@/games/tents/ui/play-record-display";
import {
  formatTentsProblemFeatures,
  tentsProblemFeatureAxisDisplays,
} from "@/games/tents/ui/problem-features";
import { tentsGameIdentity } from "@/games/tents/ui/tents-game-identity";

export const tentsCatalogEntry = createGameCatalogEntry({
  identity: tentsGameIdentity,
  silhouette,
  searchWords: ["テントとき", "キャンプ"],
  homePath: "/puzzles/tents",
  playRecordDisplay: tentsPlayRecordDisplay,
  isPlayRecord: isTentsPlayRecord,
  canSelectProblemById: canSelectTentsProblemById,
  restoreRecordedResult: restoreTentsRecordedResult,
  RecordedResult: RecordedTentsResult,
  listPoolProblemIds: listTentsPoolProblemIds,
  findPoolProblemFeatures: findTentsPoolProblemFeatures,
  formatProblemFeatures: formatTentsProblemFeatures,
  problemFeatureAxes: tentsProblemFeatureAxes,
  problemFeatureAxisDisplays: tentsProblemFeatureAxisDisplays,
});
