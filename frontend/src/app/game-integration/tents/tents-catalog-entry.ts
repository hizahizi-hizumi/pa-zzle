import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedTentsResult } from "@/app/game-integration/tents/RecordedTentsResult";
import { TENTS_DISPLAY_NAME } from "@/games/tents/display-name";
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
import { tentsPictogram } from "@/games/tents/ui/tents-pictogram";

export const tentsCatalogEntry = createGameCatalogEntry({
  name: TENTS_DISPLAY_NAME,
  pictogram: tentsPictogram,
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
