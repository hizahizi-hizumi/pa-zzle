import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedPearlLoopResult } from "@/app/game-integration/pearl-loop/RecordedPearlLoopResult";
import { PEARL_LOOP_DISPLAY_NAME } from "@/games/pearl-loop/display-name";
import {
  isPearlLoopPlayRecord,
  restorePearlLoopRecordedResult,
} from "@/games/pearl-loop/play-record";
import {
  findPearlLoopPoolProblemFeatures,
  listPearlLoopPoolProblemIds,
  pearlLoopProblemFeatureAxes,
} from "@/games/pearl-loop/problem/problem-pool";
import { canSelectPearlLoopProblemById } from "@/games/pearl-loop/problem-selection";
import { pearlLoopPictogram } from "@/games/pearl-loop/ui/pearl-loop-pictogram";
import { pearlLoopPlayRecordDisplay } from "@/games/pearl-loop/ui/play-record-display";
import {
  formatPearlLoopProblemFeatures,
  pearlLoopProblemFeatureAxisDisplays,
} from "@/games/pearl-loop/ui/problem-features";

export const pearlLoopCatalogEntry = createGameCatalogEntry({
  name: PEARL_LOOP_DISPLAY_NAME,
  pictogram: pearlLoopPictogram,
  homePath: "/puzzles/pearl-loop",
  playRecordDisplay: pearlLoopPlayRecordDisplay,
  isPlayRecord: isPearlLoopPlayRecord,
  canSelectProblemById: canSelectPearlLoopProblemById,
  restoreRecordedResult: restorePearlLoopRecordedResult,
  RecordedResult: RecordedPearlLoopResult,
  listPoolProblemIds: listPearlLoopPoolProblemIds,
  findPoolProblemFeatures: findPearlLoopPoolProblemFeatures,
  formatProblemFeatures: formatPearlLoopProblemFeatures,
  problemFeatureAxes: pearlLoopProblemFeatureAxes,
  problemFeatureAxisDisplays: pearlLoopProblemFeatureAxisDisplays,
});
