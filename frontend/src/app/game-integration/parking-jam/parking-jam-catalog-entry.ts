import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedParkingJamResult } from "@/app/game-integration/parking-jam/RecordedParkingJamResult";
import silhouette from "@/games/parking-jam/assets/silhouette.svg?raw";
import {
  isParkingJamPlayRecord,
  restoreParkingJamRecordedResult,
} from "@/games/parking-jam/play-record";
import {
  findParkingJamPoolProblemFeatures,
  listParkingJamPoolProblemIds,
  parkingJamProblemFeatureAxes,
} from "@/games/parking-jam/problem/problem-pool";
import { canSelectParkingJamProblemById } from "@/games/parking-jam/problem-selection";
import { parkingJamGameIdentity } from "@/games/parking-jam/ui/parking-jam-game-identity";
import { parkingJamPlayRecordDisplay } from "@/games/parking-jam/ui/play-record-display";
import {
  formatParkingJamProblemFeatures,
  parkingJamProblemFeatureAxisDisplays,
} from "@/games/parking-jam/ui/problem-features";

export const parkingJamCatalogEntry = createGameCatalogEntry({
  identity: parkingJamGameIdentity,
  silhouette,
  searchWords: ["駐車場", "ちゅうしゃじょう", "車", "くるま"],
  homePath: "/puzzles/parking-jam",
  playRecordDisplay: parkingJamPlayRecordDisplay,
  isPlayRecord: isParkingJamPlayRecord,
  canSelectProblemById: canSelectParkingJamProblemById,
  restoreRecordedResult: restoreParkingJamRecordedResult,
  RecordedResult: RecordedParkingJamResult,
  listPoolProblemIds: listParkingJamPoolProblemIds,
  findPoolProblemFeatures: findParkingJamPoolProblemFeatures,
  formatProblemFeatures: formatParkingJamProblemFeatures,
  problemFeatureAxes: parkingJamProblemFeatureAxes,
  problemFeatureAxisDisplays: parkingJamProblemFeatureAxisDisplays,
});
