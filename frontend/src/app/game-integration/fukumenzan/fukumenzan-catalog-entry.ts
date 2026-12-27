import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedFukumenzanResult } from "@/app/game-integration/fukumenzan/RecordedFukumenzanResult";
import { FUKUMENZAN_DISPLAY_NAME } from "@/games/fukumenzan/display-name";
import {
  isFukumenzanPlayRecord,
  restoreFukumenzanRecordedResult,
} from "@/games/fukumenzan/play-record";
import {
  findFukumenzanPoolProblemFeatures,
  fukumenzanProblemFeatureAxes,
  listFukumenzanPoolProblemIds,
} from "@/games/fukumenzan/problem/problem-pool";
import { canSelectFukumenzanProblemById } from "@/games/fukumenzan/problem-selection";
import { fukumenzanPictogram } from "@/games/fukumenzan/ui/fukumenzan-pictogram";
import { fukumenzanPlayRecordDisplay } from "@/games/fukumenzan/ui/play-record-display";
import {
  formatFukumenzanProblemFeatures,
  fukumenzanProblemFeatureAxisDisplays,
} from "@/games/fukumenzan/ui/problem-features";

export const fukumenzanCatalogEntry = createGameCatalogEntry({
  name: FUKUMENZAN_DISPLAY_NAME,
  pictogram: fukumenzanPictogram,
  homePath: "/puzzles/fukumenzan",
  playRecordDisplay: fukumenzanPlayRecordDisplay,
  isPlayRecord: isFukumenzanPlayRecord,
  canSelectProblemById: canSelectFukumenzanProblemById,
  restoreRecordedResult: restoreFukumenzanRecordedResult,
  RecordedResult: RecordedFukumenzanResult,
  listPoolProblemIds: listFukumenzanPoolProblemIds,
  findPoolProblemFeatures: findFukumenzanPoolProblemFeatures,
  formatProblemFeatures: formatFukumenzanProblemFeatures,
  problemFeatureAxes: fukumenzanProblemFeatureAxes,
  problemFeatureAxisDisplays: fukumenzanProblemFeatureAxisDisplays,
});
