import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedLightsOffResult } from "@/app/game-integration/lights-off/RecordedLightsOffResult";
import silhouette from "@/games/lights-off/assets/silhouette.svg?raw";
import {
  isLightsOffPlayRecord,
  restoreLightsOffRecordedResult,
} from "@/games/lights-off/play-record";
import {
  findLightsOffPoolProblemFeatures,
  lightsOffProblemFeatureAxes,
  listLightsOffPoolProblemIds,
} from "@/games/lights-off/problem/problem-pool";
import { canSelectLightsOffProblemById } from "@/games/lights-off/problem-selection";
import { lightsOffGameIdentity } from "@/games/lights-off/ui/lights-off-game-identity";
import { lightsOffPlayRecordDisplay } from "@/games/lights-off/ui/play-record-display";
import {
  formatLightsOffProblemFeatures,
  lightsOffProblemFeatureAxisDisplays,
} from "@/games/lights-off/ui/problem-features";

export const lightsOffCatalogEntry = createGameCatalogEntry({
  identity: lightsOffGameIdentity,
  silhouette,
  searchWords: ["消灯", "しょうとう", "明かり", "あかり"],
  homePath: "/puzzles/lights-off",
  playRecordDisplay: lightsOffPlayRecordDisplay,
  isPlayRecord: isLightsOffPlayRecord,
  canSelectProblemById: canSelectLightsOffProblemById,
  restoreRecordedResult: restoreLightsOffRecordedResult,
  RecordedResult: RecordedLightsOffResult,
  listPoolProblemIds: listLightsOffPoolProblemIds,
  findPoolProblemFeatures: findLightsOffPoolProblemFeatures,
  formatProblemFeatures: formatLightsOffProblemFeatures,
  problemFeatureAxes: lightsOffProblemFeatureAxes,
  problemFeatureAxisDisplays: lightsOffProblemFeatureAxisDisplays,
});
