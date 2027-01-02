import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedTangramResult } from "@/app/game-integration/tangram/RecordedTangramResult";
import silhouette from "@/games/tangram/assets/silhouette.svg?raw";
import {
  isTangramPlayRecord,
  restoreTangramRecordedResult,
} from "@/games/tangram/play-record";
import {
  findTangramPoolProblemFeatures,
  listTangramPoolProblemIds,
  tangramProblemFeatureAxes,
} from "@/games/tangram/problem/problem-pool";
import { canSelectTangramProblemById } from "@/games/tangram/problem-selection";
import { tangramPlayRecordDisplay } from "@/games/tangram/ui/play-record-display";
import {
  formatTangramProblemFeatures,
  tangramProblemFeatureAxisDisplays,
} from "@/games/tangram/ui/problem-features";
import { tangramGameIdentity } from "@/games/tangram/ui/tangram-game-identity";

export const tangramCatalogEntry = createGameCatalogEntry({
  identity: tangramGameIdentity,
  silhouette,
  searchWords: ["影", "かげ", "三角形", "さんかくけい"],
  homePath: "/puzzles/tangram",
  playRecordDisplay: tangramPlayRecordDisplay,
  isPlayRecord: isTangramPlayRecord,
  canSelectProblemById: canSelectTangramProblemById,
  restoreRecordedResult: restoreTangramRecordedResult,
  RecordedResult: RecordedTangramResult,
  listPoolProblemIds: listTangramPoolProblemIds,
  findPoolProblemFeatures: findTangramPoolProblemFeatures,
  formatProblemFeatures: formatTangramProblemFeatures,
  problemFeatureAxes: tangramProblemFeatureAxes,
  problemFeatureAxisDisplays: tangramProblemFeatureAxisDisplays,
});
