import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedIceFloorMazeResult } from "@/app/game-integration/ice-floor-maze/RecordedIceFloorMazeResult";
import { ICE_FLOOR_MAZE_DISPLAY_NAME } from "@/games/ice-floor-maze/display-name";
import {
  isIceFloorMazePlayRecord,
  restoreIceFloorMazeRecordedResult,
} from "@/games/ice-floor-maze/play-record";
import { listIceFloorMazePoolProblemIds } from "@/games/ice-floor-maze/problem/problem-pool";
import {
  findIceFloorMazePoolProblemFeatures,
  iceFloorMazeProblemFeatureAxes,
} from "@/games/ice-floor-maze/problem-features";
import { canSelectIceFloorMazeProblemById } from "@/games/ice-floor-maze/problem-selection";
import { iceFloorMazePictogram } from "@/games/ice-floor-maze/ui/ice-floor-maze-pictogram";
import { iceFloorMazePlayRecordDisplay } from "@/games/ice-floor-maze/ui/play-record-display";
import {
  formatIceFloorMazeProblemFeatures,
  iceFloorMazeProblemFeatureAxisDisplays,
} from "@/games/ice-floor-maze/ui/problem-features";

export const iceFloorMazeCatalogEntry = createGameCatalogEntry({
  name: ICE_FLOOR_MAZE_DISPLAY_NAME,
  pictogram: iceFloorMazePictogram,
  homePath: "/puzzles/ice-floor-maze",
  playRecordDisplay: iceFloorMazePlayRecordDisplay,
  isPlayRecord: isIceFloorMazePlayRecord,
  canSelectProblemById: canSelectIceFloorMazeProblemById,
  restoreRecordedResult: restoreIceFloorMazeRecordedResult,
  RecordedResult: RecordedIceFloorMazeResult,
  listPoolProblemIds: listIceFloorMazePoolProblemIds,
  findPoolProblemFeatures: findIceFloorMazePoolProblemFeatures,
  formatProblemFeatures: formatIceFloorMazeProblemFeatures,
  problemFeatureAxes: iceFloorMazeProblemFeatureAxes,
  problemFeatureAxisDisplays: iceFloorMazeProblemFeatureAxisDisplays,
});
