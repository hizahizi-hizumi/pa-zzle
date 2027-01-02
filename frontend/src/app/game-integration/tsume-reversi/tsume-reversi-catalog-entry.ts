import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedTsumeReversiResult } from "@/app/game-integration/tsume-reversi/RecordedTsumeReversiResult";
import silhouette from "@/games/tsume-reversi/assets/silhouette.svg?raw";
import {
  isTsumeReversiPlayRecord,
  restoreTsumeReversiRecordedResult,
} from "@/games/tsume-reversi/play-record";
import {
  findTsumeReversiPoolProblemFeatures,
  listTsumeReversiPoolProblemIds,
  tsumeReversiProblemFeatureAxes,
} from "@/games/tsume-reversi/problem/problem-pool";
import { canSelectTsumeReversiProblemById } from "@/games/tsume-reversi/problem-selection";
import { tsumeReversiPlayRecordDisplay } from "@/games/tsume-reversi/ui/play-record-display";
import {
  formatTsumeReversiProblemFeatures,
  tsumeReversiProblemFeatureAxisDisplays,
} from "@/games/tsume-reversi/ui/problem-features";
import { tsumeReversiGameIdentity } from "@/games/tsume-reversi/ui/tsume-reversi-game-identity";

export const tsumeReversiCatalogEntry = createGameCatalogEntry({
  identity: tsumeReversiGameIdentity,
  silhouette,
  searchWords: ["つめりばーし", "石", "いし"],
  homePath: "/puzzles/tsume-reversi",
  playRecordDisplay: tsumeReversiPlayRecordDisplay,
  isPlayRecord: isTsumeReversiPlayRecord,
  canSelectProblemById: canSelectTsumeReversiProblemById,
  restoreRecordedResult: restoreTsumeReversiRecordedResult,
  RecordedResult: RecordedTsumeReversiResult,
  listPoolProblemIds: listTsumeReversiPoolProblemIds,
  findPoolProblemFeatures: findTsumeReversiPoolProblemFeatures,
  formatProblemFeatures: formatTsumeReversiProblemFeatures,
  problemFeatureAxes: tsumeReversiProblemFeatureAxes,
  problemFeatureAxisDisplays: tsumeReversiProblemFeatureAxisDisplays,
});
