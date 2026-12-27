import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedHitofudePuzzleResult } from "@/app/game-integration/hitofude-puzzle/RecordedHitofudePuzzleResult";
import silhouette from "@/games/hitofude-puzzle/assets/silhouette.svg?raw";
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
import { hitofudePuzzleGameIdentity } from "@/games/hitofude-puzzle/ui/hitofude-puzzle-game-identity";
import { hitofudePuzzlePlayRecordDisplay } from "@/games/hitofude-puzzle/ui/play-record-display";
import {
  formatHitofudePuzzleProblemFeatures,
  hitofudePuzzleProblemFeatureAxisDisplays,
} from "@/games/hitofude-puzzle/ui/problem-features";

export const hitofudePuzzleCatalogEntry = createGameCatalogEntry({
  identity: hitofudePuzzleGameIdentity,
  silhouette,
  searchWords: ["ひとふでパズル", "一筆書き", "ひとふでがき"],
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
