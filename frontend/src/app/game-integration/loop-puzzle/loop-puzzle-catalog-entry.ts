import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedLoopPuzzleResult } from "@/app/game-integration/loop-puzzle/RecordedLoopPuzzleResult";
import silhouette from "@/games/loop-puzzle/assets/silhouette.svg?raw";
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
import { loopPuzzleGameIdentity } from "@/games/loop-puzzle/ui/loop-puzzle-game-identity";
import { loopPuzzlePlayRecordDisplay } from "@/games/loop-puzzle/ui/play-record-display";
import {
  formatLoopPuzzleProblemFeatures,
  loopPuzzleProblemFeatureAxisDisplays,
} from "@/games/loop-puzzle/ui/problem-features";

export const loopPuzzleCatalogEntry = createGameCatalogEntry({
  identity: loopPuzzleGameIdentity,
  silhouette,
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
