import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedTakuzuResult } from "@/app/game-integration/takuzu/RecordedTakuzuResult";
import { TAKUZU_DISPLAY_NAME } from "@/games/takuzu/display-name";
import {
  isTakuzuPlayRecord,
  restoreTakuzuRecordedResult,
} from "@/games/takuzu/play-record";
import {
  findTakuzuPoolProblemFeatures,
  listTakuzuPoolProblemIds,
  takuzuProblemFeatureAxes,
} from "@/games/takuzu/problem/problem-pool";
import { canSelectTakuzuProblemById } from "@/games/takuzu/problem-selection";
import { takuzuPlayRecordDisplay } from "@/games/takuzu/ui/play-record-display";
import {
  formatTakuzuProblemFeatures,
  takuzuProblemFeatureAxisDisplays,
} from "@/games/takuzu/ui/problem-features";
import { takuzuPictogram } from "@/games/takuzu/ui/takuzu-pictogram";

export const takuzuCatalogEntry = createGameCatalogEntry({
  name: TAKUZU_DISPLAY_NAME,
  pictogram: takuzuPictogram,
  homePath: "/puzzles/takuzu",
  playRecordDisplay: takuzuPlayRecordDisplay,
  isPlayRecord: isTakuzuPlayRecord,
  canSelectProblemById: canSelectTakuzuProblemById,
  restoreRecordedResult: restoreTakuzuRecordedResult,
  RecordedResult: RecordedTakuzuResult,
  listPoolProblemIds: listTakuzuPoolProblemIds,
  findPoolProblemFeatures: findTakuzuPoolProblemFeatures,
  formatProblemFeatures: formatTakuzuProblemFeatures,
  problemFeatureAxes: takuzuProblemFeatureAxes,
  problemFeatureAxisDisplays: takuzuProblemFeatureAxisDisplays,
});
