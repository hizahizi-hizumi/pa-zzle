import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedNumberPyramidResult } from "@/app/game-integration/number-pyramid/RecordedNumberPyramidResult";
import silhouette from "@/games/number-pyramid/assets/silhouette.svg?raw";
import {
  isNumberPyramidPlayRecord,
  restoreNumberPyramidRecordedResult,
} from "@/games/number-pyramid/play-record";
import {
  findNumberPyramidPoolProblemFeatures,
  listNumberPyramidPoolProblemIds,
  numberPyramidProblemFeatureAxes,
} from "@/games/number-pyramid/problem/problem-pool";
import { canSelectNumberPyramidProblemById } from "@/games/number-pyramid/problem-selection";
import { numberPyramidGameIdentity } from "@/games/number-pyramid/ui/number-pyramid-game-identity";
import { numberPyramidPlayRecordDisplay } from "@/games/number-pyramid/ui/play-record-display";
import {
  formatNumberPyramidProblemFeatures,
  numberPyramidProblemFeatureAxisDisplays,
} from "@/games/number-pyramid/ui/problem-features";

export const numberPyramidCatalogEntry = createGameCatalogEntry({
  identity: numberPyramidGameIdentity,
  silhouette,
  searchWords: ["すうじ", "ナンバーピラミッド", "足し算", "たしざん"],
  homePath: "/puzzles/number-pyramid",
  playRecordDisplay: numberPyramidPlayRecordDisplay,
  isPlayRecord: isNumberPyramidPlayRecord,
  canSelectProblemById: canSelectNumberPyramidProblemById,
  restoreRecordedResult: restoreNumberPyramidRecordedResult,
  RecordedResult: RecordedNumberPyramidResult,
  listPoolProblemIds: listNumberPyramidPoolProblemIds,
  findPoolProblemFeatures: findNumberPyramidPoolProblemFeatures,
  formatProblemFeatures: formatNumberPyramidProblemFeatures,
  problemFeatureAxes: numberPyramidProblemFeatureAxes,
  problemFeatureAxisDisplays: numberPyramidProblemFeatureAxisDisplays,
});
