import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedNurikabeResult } from "@/app/game-integration/nurikabe/RecordedNurikabeResult";
import silhouette from "@/games/nurikabe/assets/silhouette.svg?raw";
import {
  isNurikabePlayRecord,
  restoreNurikabeRecordedResult,
} from "@/games/nurikabe/play-record";
import {
  findNurikabePoolProblemFeatures,
  listNurikabePoolProblemIds,
  nurikabeProblemFeatureAxes,
} from "@/games/nurikabe/problem/problem-pool";
import { canSelectNurikabeProblemById } from "@/games/nurikabe/problem-selection";
import { nurikabeGameIdentity } from "@/games/nurikabe/ui/nurikabe-game-identity";
import { nurikabePlayRecordDisplay } from "@/games/nurikabe/ui/play-record-display";
import {
  formatNurikabeProblemFeatures,
  nurikabeProblemFeatureAxisDisplays,
} from "@/games/nurikabe/ui/problem-features";

export const nurikabeCatalogEntry = createGameCatalogEntry({
  identity: nurikabeGameIdentity,
  silhouette,
  homePath: "/puzzles/nurikabe",
  playRecordDisplay: nurikabePlayRecordDisplay,
  isPlayRecord: isNurikabePlayRecord,
  canSelectProblemById: canSelectNurikabeProblemById,
  restoreRecordedResult: restoreNurikabeRecordedResult,
  RecordedResult: RecordedNurikabeResult,
  listPoolProblemIds: listNurikabePoolProblemIds,
  findPoolProblemFeatures: findNurikabePoolProblemFeatures,
  formatProblemFeatures: formatNurikabeProblemFeatures,
  problemFeatureAxes: nurikabeProblemFeatureAxes,
  problemFeatureAxisDisplays: nurikabeProblemFeatureAxisDisplays,
});
