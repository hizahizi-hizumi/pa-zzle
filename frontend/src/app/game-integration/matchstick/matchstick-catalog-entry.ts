import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedMatchstickResult } from "@/app/game-integration/matchstick/RecordedMatchstickResult";
import silhouette from "@/games/matchstick/assets/silhouette.svg?raw";
import {
  isMatchstickPlayRecord,
  restoreMatchstickRecordedResult,
} from "@/games/matchstick/play-record";
import {
  findMatchstickPoolProblemFeatures,
  listMatchstickPoolProblemIds,
  matchstickProblemFeatureAxes,
} from "@/games/matchstick/problem/problem-pool";
import { canSelectMatchstickProblemById } from "@/games/matchstick/problem-selection";
import { matchstickGameIdentity } from "@/games/matchstick/ui/matchstick-game-identity";
import { matchstickPlayRecordDisplay } from "@/games/matchstick/ui/play-record-display";
import {
  formatMatchstickProblemFeatures,
  matchstickProblemFeatureAxisDisplays,
} from "@/games/matchstick/ui/problem-features";

export const matchstickCatalogEntry = createGameCatalogEntry({
  identity: matchstickGameIdentity,
  silhouette,
  searchWords: ["まっちぼう", "計算", "けいさん", "数式", "すうしき"],
  homePath: "/puzzles/matchstick",
  playRecordDisplay: matchstickPlayRecordDisplay,
  isPlayRecord: isMatchstickPlayRecord,
  canSelectProblemById: canSelectMatchstickProblemById,
  restoreRecordedResult: restoreMatchstickRecordedResult,
  RecordedResult: RecordedMatchstickResult,
  listPoolProblemIds: listMatchstickPoolProblemIds,
  findPoolProblemFeatures: findMatchstickPoolProblemFeatures,
  formatProblemFeatures: formatMatchstickProblemFeatures,
  problemFeatureAxes: matchstickProblemFeatureAxes,
  problemFeatureAxisDisplays: matchstickProblemFeatureAxisDisplays,
});
