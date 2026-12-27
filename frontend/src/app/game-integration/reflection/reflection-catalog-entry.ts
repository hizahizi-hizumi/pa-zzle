import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedReflectionResult } from "@/app/game-integration/reflection/RecordedReflectionResult";
import { REFLECTION_DISPLAY_NAME } from "@/games/reflection/display-name";
import {
  isReflectionPlayRecord,
  restoreReflectionRecordedResult,
} from "@/games/reflection/play-record";
import {
  findReflectionPoolProblemFeatures,
  listReflectionPoolProblemIds,
  reflectionProblemFeatureAxes,
} from "@/games/reflection/problem/problem-pool";
import { canSelectReflectionProblemById } from "@/games/reflection/problem-selection";
import { reflectionPlayRecordDisplay } from "@/games/reflection/ui/play-record-display";
import {
  formatReflectionProblemFeatures,
  reflectionProblemFeatureAxisDisplays,
} from "@/games/reflection/ui/problem-features";
import { reflectionPictogram } from "@/games/reflection/ui/reflection-pictogram";

export const reflectionCatalogEntry = createGameCatalogEntry({
  name: REFLECTION_DISPLAY_NAME,
  pictogram: reflectionPictogram,
  homePath: "/puzzles/reflection",
  playRecordDisplay: reflectionPlayRecordDisplay,
  isPlayRecord: isReflectionPlayRecord,
  canSelectProblemById: canSelectReflectionProblemById,
  restoreRecordedResult: restoreReflectionRecordedResult,
  RecordedResult: RecordedReflectionResult,
  listPoolProblemIds: listReflectionPoolProblemIds,
  findPoolProblemFeatures: findReflectionPoolProblemFeatures,
  formatProblemFeatures: formatReflectionProblemFeatures,
  problemFeatureAxes: reflectionProblemFeatureAxes,
  problemFeatureAxisDisplays: reflectionProblemFeatureAxisDisplays,
});
