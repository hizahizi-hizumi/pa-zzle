import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedNurikabeResult } from "@/app/game-integration/nurikabe/RecordedNurikabeResult";
import { NURIKABE_DISPLAY_NAME } from "@/games/nurikabe/display-name";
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
import { nurikabePictogram } from "@/games/nurikabe/ui/nurikabe-pictogram";
import { nurikabePlayRecordDisplay } from "@/games/nurikabe/ui/play-record-display";
import {
  formatNurikabeProblemFeatures,
  nurikabeProblemFeatureAxisDisplays,
} from "@/games/nurikabe/ui/problem-features";

export const nurikabeCatalogEntry = createGameCatalogEntry({
  name: NURIKABE_DISPLAY_NAME,
  pictogram: nurikabePictogram,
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
