import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedFukumenzanResult } from "@/app/game-integration/fukumenzan/RecordedFukumenzanResult";
import silhouette from "@/games/fukumenzan/assets/silhouette.svg?raw";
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
import { fukumenzanGameIdentity } from "@/games/fukumenzan/ui/fukumenzan-game-identity";
import { fukumenzanPlayRecordDisplay } from "@/games/fukumenzan/ui/play-record-display";
import {
  formatFukumenzanProblemFeatures,
  fukumenzanProblemFeatureAxisDisplays,
} from "@/games/fukumenzan/ui/problem-features";

export const fukumenzanCatalogEntry = createGameCatalogEntry({
  identity: fukumenzanGameIdentity,
  silhouette,
  searchWords: ["ふくめんざん", "計算", "数字", "すうじ", "けいさん"],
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
