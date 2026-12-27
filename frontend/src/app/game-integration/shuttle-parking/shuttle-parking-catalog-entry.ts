import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedShuttleParkingResult } from "@/app/game-integration/shuttle-parking/RecordedShuttleParkingResult";
import { SHUTTLE_PARKING_DISPLAY_NAME } from "@/games/shuttle-parking/display-name";
import {
  isShuttleParkingPlayRecord,
  restoreShuttleParkingRecordedResult,
} from "@/games/shuttle-parking/play-record";
import {
  findShuttleParkingPoolProblemFeatures,
  listShuttleParkingPoolProblemIds,
  shuttleParkingProblemFeatureAxes,
} from "@/games/shuttle-parking/problem/problem-pool";
import { canSelectShuttleParkingProblemById } from "@/games/shuttle-parking/problem-selection";
import { shuttleParkingPlayRecordDisplay } from "@/games/shuttle-parking/ui/play-record-display";
import {
  formatShuttleParkingProblemFeatures,
  shuttleParkingProblemFeatureAxisDisplays,
} from "@/games/shuttle-parking/ui/problem-features";
import { shuttleParkingPictogram } from "@/games/shuttle-parking/ui/shuttle-parking-pictogram";

export const shuttleParkingCatalogEntry = createGameCatalogEntry({
  name: SHUTTLE_PARKING_DISPLAY_NAME,
  pictogram: shuttleParkingPictogram,
  homePath: "/puzzles/shuttle-parking",
  playRecordDisplay: shuttleParkingPlayRecordDisplay,
  isPlayRecord: isShuttleParkingPlayRecord,
  canSelectProblemById: canSelectShuttleParkingProblemById,
  restoreRecordedResult: restoreShuttleParkingRecordedResult,
  RecordedResult: RecordedShuttleParkingResult,
  listPoolProblemIds: listShuttleParkingPoolProblemIds,
  findPoolProblemFeatures: findShuttleParkingPoolProblemFeatures,
  formatProblemFeatures: formatShuttleParkingProblemFeatures,
  problemFeatureAxes: shuttleParkingProblemFeatureAxes,
  problemFeatureAxisDisplays: shuttleParkingProblemFeatureAxisDisplays,
});
