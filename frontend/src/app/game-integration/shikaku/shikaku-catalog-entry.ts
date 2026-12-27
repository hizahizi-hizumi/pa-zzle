import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedShikakuResult } from "@/app/game-integration/shikaku/RecordedShikakuResult";
import { SHIKAKU_DISPLAY_NAME } from "@/games/shikaku/display-name";
import {
  isShikakuPlayRecord,
  restoreShikakuRecordedResult,
} from "@/games/shikaku/play-record";
import {
  findShikakuPoolProblemFeatures,
  listShikakuPoolProblemIds,
  shikakuProblemFeatureAxes,
} from "@/games/shikaku/problem/problem-pool";
import { canSelectShikakuProblemById } from "@/games/shikaku/problem-selection";
import { shikakuPlayRecordDisplay } from "@/games/shikaku/ui/play-record-display";
import {
  formatShikakuProblemFeatures,
  shikakuProblemFeatureAxisDisplays,
} from "@/games/shikaku/ui/problem-features";
import { shikakuPictogram } from "@/games/shikaku/ui/shikaku-pictogram";

export const shikakuCatalogEntry = createGameCatalogEntry({
  name: SHIKAKU_DISPLAY_NAME,
  pictogram: shikakuPictogram,
  homePath: "/puzzles/shikaku",
  playRecordDisplay: shikakuPlayRecordDisplay,
  isPlayRecord: isShikakuPlayRecord,
  canSelectProblemById: canSelectShikakuProblemById,
  restoreRecordedResult: restoreShikakuRecordedResult,
  RecordedResult: RecordedShikakuResult,
  listPoolProblemIds: listShikakuPoolProblemIds,
  findPoolProblemFeatures: findShikakuPoolProblemFeatures,
  formatProblemFeatures: formatShikakuProblemFeatures,
  problemFeatureAxes: shikakuProblemFeatureAxes,
  problemFeatureAxisDisplays: shikakuProblemFeatureAxisDisplays,
});
