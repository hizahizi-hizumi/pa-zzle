import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedPearlLoopResult } from "@/app/game-integration/pearl-loop/RecordedPearlLoopResult";
import silhouette from "@/games/pearl-loop/assets/silhouette.svg?raw";
import {
  isPearlLoopPlayRecord,
  restorePearlLoopRecordedResult,
} from "@/games/pearl-loop/play-record";
import {
  findPearlLoopPoolProblemFeatures,
  listPearlLoopPoolProblemIds,
  pearlLoopProblemFeatureAxes,
} from "@/games/pearl-loop/problem/problem-pool";
import { canSelectPearlLoopProblemById } from "@/games/pearl-loop/problem-selection";
import { pearlLoopGameIdentity } from "@/games/pearl-loop/ui/pearl-loop-game-identity";
import { pearlLoopPlayRecordDisplay } from "@/games/pearl-loop/ui/play-record-display";
import {
  formatPearlLoopProblemFeatures,
  pearlLoopProblemFeatureAxisDisplays,
} from "@/games/pearl-loop/ui/problem-features";

export const pearlLoopCatalogEntry = createGameCatalogEntry({
  identity: pearlLoopGameIdentity,
  silhouette,
  searchWords: ["しんじゅつなぎ"],
  homePath: "/puzzles/pearl-loop",
  playRecordDisplay: pearlLoopPlayRecordDisplay,
  isPlayRecord: isPearlLoopPlayRecord,
  canSelectProblemById: canSelectPearlLoopProblemById,
  restoreRecordedResult: restorePearlLoopRecordedResult,
  RecordedResult: RecordedPearlLoopResult,
  listPoolProblemIds: listPearlLoopPoolProblemIds,
  findPoolProblemFeatures: findPearlLoopPoolProblemFeatures,
  formatProblemFeatures: formatPearlLoopProblemFeatures,
  problemFeatureAxes: pearlLoopProblemFeatureAxes,
  problemFeatureAxisDisplays: pearlLoopProblemFeatureAxisDisplays,
});
