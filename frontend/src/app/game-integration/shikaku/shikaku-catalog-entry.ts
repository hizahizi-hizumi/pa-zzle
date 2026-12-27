import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedShikakuResult } from "@/app/game-integration/shikaku/RecordedShikakuResult";
import silhouette from "@/games/shikaku/assets/silhouette.svg?raw";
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
import { shikakuGameIdentity } from "@/games/shikaku/ui/shikaku-game-identity";

export const shikakuCatalogEntry = createGameCatalogEntry({
  identity: shikakuGameIdentity,
  silhouette,
  searchWords: ["しかくにきれ"],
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
