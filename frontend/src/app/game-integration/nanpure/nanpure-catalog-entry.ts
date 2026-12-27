import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedNanpureResult } from "@/app/game-integration/nanpure/RecordedNanpureResult";
import silhouette from "@/games/nanpure/assets/silhouette.svg?raw";
import {
  isNanpurePlayRecord,
  restoreNanpureRecordedResult,
} from "@/games/nanpure/play-record";
import {
  findNanpurePoolProblemFeatures,
  listNanpurePoolProblemIds,
  nanpureProblemFeatureAxes,
} from "@/games/nanpure/problem/problem-pool";
import { canSelectNanpureProblemById } from "@/games/nanpure/problem-selection";
import { nanpureGameIdentity } from "@/games/nanpure/ui/nanpure-game-identity";
import { nanpurePlayRecordDisplay } from "@/games/nanpure/ui/play-record-display";
import {
  formatNanpureProblemFeatures,
  nanpureProblemFeatureAxisDisplays,
} from "@/games/nanpure/ui/problem-features";

export const nanpureCatalogEntry = createGameCatalogEntry({
  identity: nanpureGameIdentity,
  silhouette,
  searchWords: ["ナンバープレース", "数字", "すうじ"],
  homePath: "/puzzles/nanpure",
  playRecordDisplay: nanpurePlayRecordDisplay,
  isPlayRecord: isNanpurePlayRecord,
  canSelectProblemById: canSelectNanpureProblemById,
  restoreRecordedResult: restoreNanpureRecordedResult,
  RecordedResult: RecordedNanpureResult,
  listPoolProblemIds: listNanpurePoolProblemIds,
  findPoolProblemFeatures: findNanpurePoolProblemFeatures,
  formatProblemFeatures: formatNanpureProblemFeatures,
  problemFeatureAxes: nanpureProblemFeatureAxes,
  problemFeatureAxisDisplays: nanpureProblemFeatureAxisDisplays,
});
