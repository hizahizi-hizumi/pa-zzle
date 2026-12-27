import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedShuttleParkingResult } from "@/app/game-integration/shuttle-parking/RecordedShuttleParkingResult";
import silhouette from "@/games/shuttle-parking/assets/silhouette.svg?raw";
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
import { shuttleParkingGameIdentity } from "@/games/shuttle-parking/ui/shuttle-parking-game-identity";

export const shuttleParkingCatalogEntry = createGameCatalogEntry({
  identity: shuttleParkingGameIdentity,
  silhouette,
  searchWords: ["そうげいパーキング", "車", "くるま"],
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
