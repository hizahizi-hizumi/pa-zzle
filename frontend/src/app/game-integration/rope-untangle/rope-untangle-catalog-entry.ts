import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedRopeUntangleResult } from "@/app/game-integration/rope-untangle/RecordedRopeUntangleResult";
import silhouette from "@/games/rope-untangle/assets/silhouette.svg?raw";
import {
  isRopeUntanglePlayRecord,
  restoreRopeUntangleRecordedResult,
} from "@/games/rope-untangle/play-record";
import {
  findRopeUntanglePoolProblemFeatures,
  listRopeUntanglePoolProblemIds,
  ropeUntangleProblemFeatureAxes,
} from "@/games/rope-untangle/problem/problem-pool";
import { canSelectRopeUntangleProblemById } from "@/games/rope-untangle/problem-selection";
import { ropeUntanglePlayRecordDisplay } from "@/games/rope-untangle/ui/play-record-display";
import {
  formatRopeUntangleProblemFeatures,
  ropeUntangleProblemFeatureAxisDisplays,
} from "@/games/rope-untangle/ui/problem-features";
import { ropeUntangleGameIdentity } from "@/games/rope-untangle/ui/rope-untangle-game-identity";

export const ropeUntangleCatalogEntry = createGameCatalogEntry({
  identity: ropeUntangleGameIdentity,
  silhouette,
  searchWords: ["ひも", "紐"],
  homePath: "/puzzles/rope-untangle",
  playRecordDisplay: ropeUntanglePlayRecordDisplay,
  isPlayRecord: isRopeUntanglePlayRecord,
  canSelectProblemById: canSelectRopeUntangleProblemById,
  restoreRecordedResult: restoreRopeUntangleRecordedResult,
  RecordedResult: RecordedRopeUntangleResult,
  listPoolProblemIds: listRopeUntanglePoolProblemIds,
  findPoolProblemFeatures: findRopeUntanglePoolProblemFeatures,
  formatProblemFeatures: formatRopeUntangleProblemFeatures,
  problemFeatureAxes: ropeUntangleProblemFeatureAxes,
  problemFeatureAxisDisplays: ropeUntangleProblemFeatureAxisDisplays,
});
