import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedSkyscrapersResult } from "@/app/game-integration/skyscrapers/RecordedSkyscrapersResult";
import silhouette from "@/games/skyscrapers/assets/silhouette.svg?raw";
import {
  isSkyscrapersPlayRecord,
  restoreSkyscrapersRecordedResult,
} from "@/games/skyscrapers/play-record";
import {
  findSkyscrapersPoolProblemFeatures,
  listSkyscrapersPoolProblemIds,
  skyscrapersProblemFeatureAxes,
} from "@/games/skyscrapers/problem/problem-pool";
import { canSelectSkyscrapersProblemById } from "@/games/skyscrapers/problem-selection";
import { skyscrapersPlayRecordDisplay } from "@/games/skyscrapers/ui/play-record-display";
import {
  formatSkyscrapersProblemFeatures,
  skyscrapersProblemFeatureAxisDisplays,
} from "@/games/skyscrapers/ui/problem-features";
import { skyscrapersGameIdentity } from "@/games/skyscrapers/ui/skyscrapers-game-identity";

export const skyscrapersCatalogEntry = createGameCatalogEntry({
  identity: skyscrapersGameIdentity,
  silhouette,
  homePath: "/puzzles/skyscrapers",
  playRecordDisplay: skyscrapersPlayRecordDisplay,
  isPlayRecord: isSkyscrapersPlayRecord,
  canSelectProblemById: canSelectSkyscrapersProblemById,
  restoreRecordedResult: restoreSkyscrapersRecordedResult,
  RecordedResult: RecordedSkyscrapersResult,
  listPoolProblemIds: listSkyscrapersPoolProblemIds,
  findPoolProblemFeatures: findSkyscrapersPoolProblemFeatures,
  formatProblemFeatures: formatSkyscrapersProblemFeatures,
  problemFeatureAxes: skyscrapersProblemFeatureAxes,
  problemFeatureAxisDisplays: skyscrapersProblemFeatureAxisDisplays,
});
