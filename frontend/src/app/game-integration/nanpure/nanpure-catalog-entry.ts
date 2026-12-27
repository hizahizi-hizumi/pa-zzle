import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedNanpureResult } from "@/app/game-integration/nanpure/RecordedNanpureResult";
import { NANPURE_DISPLAY_NAME } from "@/games/nanpure/display-name";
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
import { nanpurePictogram } from "@/games/nanpure/ui/nanpure-pictogram";
import { nanpurePlayRecordDisplay } from "@/games/nanpure/ui/play-record-display";
import {
  formatNanpureProblemFeatures,
  nanpureProblemFeatureAxisDisplays,
} from "@/games/nanpure/ui/problem-features";

export const nanpureCatalogEntry = createGameCatalogEntry({
  name: NANPURE_DISPLAY_NAME,
  pictogram: nanpurePictogram,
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
