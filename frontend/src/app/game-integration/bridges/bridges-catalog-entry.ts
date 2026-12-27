import { RecordedBridgesResult } from "@/app/game-integration/bridges/RecordedBridgesResult";
import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import silhouette from "@/games/bridges/assets/silhouette.svg?raw";
import {
  isBridgesPlayRecord,
  restoreBridgesRecordedResult,
} from "@/games/bridges/play-record";
import {
  bridgesProblemFeatureAxes,
  findBridgesPoolProblemFeatures,
  listBridgesPoolProblemIds,
} from "@/games/bridges/problem/problem-pool";
import { canSelectBridgesProblemById } from "@/games/bridges/problem-selection";
import { bridgesGameIdentity } from "@/games/bridges/ui/bridges-game-identity";
import { bridgesPlayRecordDisplay } from "@/games/bridges/ui/play-record-display";
import {
  bridgesProblemFeatureAxisDisplays,
  formatBridgesProblemFeatures,
} from "@/games/bridges/ui/problem-features";

export const bridgesCatalogEntry = createGameCatalogEntry({
  identity: bridgesGameIdentity,
  silhouette,
  searchWords: ["橋", "はし"],
  homePath: "/puzzles/bridges",
  playRecordDisplay: bridgesPlayRecordDisplay,
  isPlayRecord: isBridgesPlayRecord,
  canSelectProblemById: canSelectBridgesProblemById,
  restoreRecordedResult: restoreBridgesRecordedResult,
  RecordedResult: RecordedBridgesResult,
  listPoolProblemIds: listBridgesPoolProblemIds,
  findPoolProblemFeatures: findBridgesPoolProblemFeatures,
  formatProblemFeatures: formatBridgesProblemFeatures,
  problemFeatureAxes: bridgesProblemFeatureAxes,
  problemFeatureAxisDisplays: bridgesProblemFeatureAxisDisplays,
});
