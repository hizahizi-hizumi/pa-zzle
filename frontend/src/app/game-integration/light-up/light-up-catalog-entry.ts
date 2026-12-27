import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedLightUpResult } from "@/app/game-integration/light-up/RecordedLightUpResult";
import { LIGHT_UP_DISPLAY_NAME } from "@/games/light-up/display-name";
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
import { lightUpPictogram } from "@/games/light-up/ui/light-up-pictogram";
import { lightUpPlayRecordDisplay } from "@/games/light-up/ui/play-record-display";
import {
  formatLightUpProblemFeatures,
  lightUpProblemFeatureAxisDisplays,
} from "@/games/light-up/ui/problem-features";

export const lightUpCatalogEntry = createGameCatalogEntry({
  name: LIGHT_UP_DISPLAY_NAME,
  pictogram: lightUpPictogram,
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
