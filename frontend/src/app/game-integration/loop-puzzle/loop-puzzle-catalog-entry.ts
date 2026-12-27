import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedLoopPuzzleResult } from "@/app/game-integration/loop-puzzle/RecordedLoopPuzzleResult";
import { LOOP_PUZZLE_DISPLAY_NAME } from "@/games/loop-puzzle/display-name";
import {
  isLoopPuzzlePlayRecord,
  restoreLoopPuzzleRecordedResult,
} from "@/games/loop-puzzle/play-record";
import {
  findLoopPuzzlePoolProblemFeatures,
  listLoopPuzzlePoolProblemIds,
  loopPuzzleProblemFeatureAxes,
} from "@/games/loop-puzzle/problem/problem-pool";
import { canSelectLoopPuzzleProblemById } from "@/games/loop-puzzle/problem-selection";
import { loopPuzzlePictogram } from "@/games/loop-puzzle/ui/loop-puzzle-pictogram";
import { loopPuzzlePlayRecordDisplay } from "@/games/loop-puzzle/ui/play-record-display";
import {
  formatLoopPuzzleProblemFeatures,
  loopPuzzleProblemFeatureAxisDisplays,
} from "@/games/loop-puzzle/ui/problem-features";

export const loopPuzzleCatalogEntry = createGameCatalogEntry({
  name: LOOP_PUZZLE_DISPLAY_NAME,
  pictogram: loopPuzzlePictogram,
  homePath: "/puzzles/loop-puzzle",
  playRecordDisplay: loopPuzzlePlayRecordDisplay,
  isPlayRecord: isLoopPuzzlePlayRecord,
  canSelectProblemById: canSelectLoopPuzzleProblemById,
  restoreRecordedResult: restoreLoopPuzzleRecordedResult,
  RecordedResult: RecordedLoopPuzzleResult,
  listPoolProblemIds: listLoopPuzzlePoolProblemIds,
  findPoolProblemFeatures: findLoopPuzzlePoolProblemFeatures,
  formatProblemFeatures: formatLoopPuzzleProblemFeatures,
  problemFeatureAxes: loopPuzzleProblemFeatureAxes,
  problemFeatureAxisDisplays: loopPuzzleProblemFeatureAxisDisplays,
});
