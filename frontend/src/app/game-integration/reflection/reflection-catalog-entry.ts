import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedReflectionResult } from "@/app/game-integration/reflection/RecordedReflectionResult";
import silhouette from "@/games/reflection/assets/silhouette.svg?raw";
import {
  isReflectionPlayRecord,
  restoreReflectionRecordedResult,
} from "@/games/reflection/play-record";
import {
  findReflectionPoolProblemFeatures,
  listReflectionPoolProblemIds,
  reflectionProblemFeatureAxes,
} from "@/games/reflection/problem/problem-pool";
import { canSelectReflectionProblemById } from "@/games/reflection/problem-selection";
import { reflectionPlayRecordDisplay } from "@/games/reflection/ui/play-record-display";
import {
  formatReflectionProblemFeatures,
  reflectionProblemFeatureAxisDisplays,
} from "@/games/reflection/ui/problem-features";
import { reflectionGameIdentity } from "@/games/reflection/ui/reflection-game-identity";

export const reflectionCatalogEntry = createGameCatalogEntry({
  identity: reflectionGameIdentity,
  silhouette,
  searchWords: ["鏡", "かがみ", "光", "ひかり"],
  homePath: "/puzzles/reflection",
  playRecordDisplay: reflectionPlayRecordDisplay,
  isPlayRecord: isReflectionPlayRecord,
  canSelectProblemById: canSelectReflectionProblemById,
  restoreRecordedResult: restoreReflectionRecordedResult,
  RecordedResult: RecordedReflectionResult,
  listPoolProblemIds: listReflectionPoolProblemIds,
  findPoolProblemFeatures: findReflectionPoolProblemFeatures,
  formatProblemFeatures: formatReflectionProblemFeatures,
  problemFeatureAxes: reflectionProblemFeatureAxes,
  problemFeatureAxisDisplays: reflectionProblemFeatureAxisDisplays,
});
