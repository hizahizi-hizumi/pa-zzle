import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedHitofudePuzzleResult } from "@/app/game-integration/hitofude-puzzle/RecordedHitofudePuzzleResult";
import { HITOFUDE_PUZZLE_DISPLAY_NAME } from "@/games/hitofude-puzzle/display-name";
import {
  isHitofudePuzzlePlayRecord,
  restoreHitofudePuzzleRecordedResult,
} from "@/games/hitofude-puzzle/play-record";
import {
  findHitofudePuzzlePoolProblemFeatures,
  hitofudePuzzleProblemFeatureAxes,
  listHitofudePuzzlePoolProblemIds,
} from "@/games/hitofude-puzzle/problem/problem-pool";
import { canSelectHitofudePuzzleProblemById } from "@/games/hitofude-puzzle/problem-selection";
import { hitofudePuzzlePictogram } from "@/games/hitofude-puzzle/ui/hitofude-puzzle-pictogram";
import { hitofudePuzzlePlayRecordDisplay } from "@/games/hitofude-puzzle/ui/play-record-display";
import {
  formatHitofudePuzzleProblemFeatures,
  hitofudePuzzleProblemFeatureAxisDisplays,
} from "@/games/hitofude-puzzle/ui/problem-features";

export const hitofudePuzzleCatalogEntry = createGameCatalogEntry({
  name: HITOFUDE_PUZZLE_DISPLAY_NAME,
  pictogram: hitofudePuzzlePictogram,
  homePath: "/puzzles/hitofude-puzzle",
  playRecordDisplay: hitofudePuzzlePlayRecordDisplay,
  isPlayRecord: isHitofudePuzzlePlayRecord,
  canSelectProblemById: canSelectHitofudePuzzleProblemById,
  restoreRecordedResult: restoreHitofudePuzzleRecordedResult,
  RecordedResult: RecordedHitofudePuzzleResult,
  listPoolProblemIds: listHitofudePuzzlePoolProblemIds,
  findPoolProblemFeatures: findHitofudePuzzlePoolProblemFeatures,
  formatProblemFeatures: formatHitofudePuzzleProblemFeatures,
  problemFeatureAxes: hitofudePuzzleProblemFeatureAxes,
  problemFeatureAxisDisplays: hitofudePuzzleProblemFeatureAxisDisplays,
});
