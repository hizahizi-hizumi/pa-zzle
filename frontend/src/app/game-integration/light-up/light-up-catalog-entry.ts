import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedLightUpResult } from "@/app/game-integration/light-up/RecordedLightUpResult";
import silhouette from "@/games/light-up/assets/silhouette.svg?raw";
import {
  isLightUpPlayRecord,
  restoreLightUpRecordedResult,
} from "@/games/light-up/play-record";
import {
  findLightUpPoolProblemFeatures,
  lightUpProblemFeatureAxes,
  listLightUpPoolProblemIds,
} from "@/games/light-up/problem/problem-pool";
import { canSelectLightUpProblemById } from "@/games/light-up/problem-selection";
import { lightUpGameIdentity } from "@/games/light-up/ui/light-up-game-identity";
import { lightUpPlayRecordDisplay } from "@/games/light-up/ui/play-record-display";
import {
  formatLightUpProblemFeatures,
  lightUpProblemFeatureAxisDisplays,
} from "@/games/light-up/ui/problem-features";

export const lightUpCatalogEntry = createGameCatalogEntry({
  identity: lightUpGameIdentity,
  silhouette,
  searchWords: ["びじゅつかん"],
  homePath: "/puzzles/light-up",
  playRecordDisplay: lightUpPlayRecordDisplay,
  isPlayRecord: isLightUpPlayRecord,
  canSelectProblemById: canSelectLightUpProblemById,
  restoreRecordedResult: restoreLightUpRecordedResult,
  RecordedResult: RecordedLightUpResult,
  listPoolProblemIds: listLightUpPoolProblemIds,
  findPoolProblemFeatures: findLightUpPoolProblemFeatures,
  formatProblemFeatures: formatLightUpProblemFeatures,
  problemFeatureAxes: lightUpProblemFeatureAxes,
  problemFeatureAxisDisplays: lightUpProblemFeatureAxisDisplays,
});
