import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedTakuzuResult } from "@/app/game-integration/takuzu/RecordedTakuzuResult";
import silhouette from "@/games/takuzu/assets/silhouette.svg?raw";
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
import { takuzuGameIdentity } from "@/games/takuzu/ui/takuzu-game-identity";

export const takuzuCatalogEntry = createGameCatalogEntry({
  identity: takuzuGameIdentity,
  silhouette,
  searchWords: ["0と1"],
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
