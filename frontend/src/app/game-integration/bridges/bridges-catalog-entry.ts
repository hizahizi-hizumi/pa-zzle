import { RecordedBridgesResult } from "@/app/game-integration/bridges/RecordedBridgesResult";
import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { BRIDGES_DISPLAY_NAME } from "@/games/bridges/display-name";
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
import { bridgesPictogram } from "@/games/bridges/ui/bridges-pictogram";
import { bridgesPlayRecordDisplay } from "@/games/bridges/ui/play-record-display";
import {
  bridgesProblemFeatureAxisDisplays,
  formatBridgesProblemFeatures,
} from "@/games/bridges/ui/problem-features";

export const bridgesCatalogEntry = createGameCatalogEntry({
  name: BRIDGES_DISPLAY_NAME,
  pictogram: bridgesPictogram,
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
