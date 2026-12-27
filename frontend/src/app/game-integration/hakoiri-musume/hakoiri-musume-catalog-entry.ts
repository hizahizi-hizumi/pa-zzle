import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedHakoiriMusumeResult } from "@/app/game-integration/hakoiri-musume/RecordedHakoiriMusumeResult";
import { HAKOIRI_MUSUME_DISPLAY_NAME } from "@/games/hakoiri-musume/display-name";
import {
  isHakoiriMusumePlayRecord,
  restoreHakoiriMusumeRecordedResult,
} from "@/games/hakoiri-musume/play-record";
import {
  findHakoiriMusumePoolProblemFeatures,
  hakoiriMusumeProblemFeatureAxes,
  listHakoiriMusumePoolProblemIds,
} from "@/games/hakoiri-musume/problem/problem-pool";
import { canSelectHakoiriMusumeProblemById } from "@/games/hakoiri-musume/problem-selection";
import { hakoiriMusumePictogram } from "@/games/hakoiri-musume/ui/hakoiri-musume-pictogram";
import { hakoiriMusumePlayRecordDisplay } from "@/games/hakoiri-musume/ui/play-record-display";
import {
  formatHakoiriMusumeProblemFeatures,
  hakoiriMusumeProblemFeatureAxisDisplays,
} from "@/games/hakoiri-musume/ui/problem-features";

export const hakoiriMusumeCatalogEntry = createGameCatalogEntry({
  name: HAKOIRI_MUSUME_DISPLAY_NAME,
  pictogram: hakoiriMusumePictogram,
  homePath: "/puzzles/hakoiri-musume",
  playRecordDisplay: hakoiriMusumePlayRecordDisplay,
  isPlayRecord: isHakoiriMusumePlayRecord,
  canSelectProblemById: canSelectHakoiriMusumeProblemById,
  restoreRecordedResult: restoreHakoiriMusumeRecordedResult,
  RecordedResult: RecordedHakoiriMusumeResult,
  listPoolProblemIds: listHakoiriMusumePoolProblemIds,
  findPoolProblemFeatures: findHakoiriMusumePoolProblemFeatures,
  formatProblemFeatures: formatHakoiriMusumeProblemFeatures,
  problemFeatureAxes: hakoiriMusumeProblemFeatureAxes,
  problemFeatureAxisDisplays: hakoiriMusumeProblemFeatureAxisDisplays,
});
