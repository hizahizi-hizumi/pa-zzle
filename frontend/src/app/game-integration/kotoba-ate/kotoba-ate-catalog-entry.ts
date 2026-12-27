import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedKotobaAteResult } from "@/app/game-integration/kotoba-ate/RecordedKotobaAteResult";
import silhouette from "@/games/kotoba-ate/assets/silhouette.svg?raw";
import {
  isKotobaAtePlayRecord,
  restoreKotobaAteRecordedResult,
} from "@/games/kotoba-ate/play-record";
import {
  findKotobaAtePoolProblemFeatures,
  listKotobaAtePoolProblemIds,
} from "@/games/kotoba-ate/problem/problem-pool";
import { canSelectKotobaAteProblemById } from "@/games/kotoba-ate/problem-selection";
import { kotobaAteGameIdentity } from "@/games/kotoba-ate/ui/kotoba-ate-game-identity";
import { kotobaAtePlayRecordDisplay } from "@/games/kotoba-ate/ui/play-record-display";
import { formatKotobaAteProblemFeatures } from "@/games/kotoba-ate/ui/problem-features";

export const kotobaAteCatalogEntry = createGameCatalogEntry({
  identity: kotobaAteGameIdentity,
  silhouette,
  searchWords: ["ことばあて", "言葉当て"],
  homePath: "/puzzles/kotoba-ate",
  playRecordDisplay: kotobaAtePlayRecordDisplay,
  isPlayRecord: isKotobaAtePlayRecord,
  canSelectProblemById: canSelectKotobaAteProblemById,
  restoreRecordedResult: restoreKotobaAteRecordedResult,
  RecordedResult: RecordedKotobaAteResult,
  listPoolProblemIds: listKotobaAtePoolProblemIds,
  findPoolProblemFeatures: findKotobaAtePoolProblemFeatures,
  formatProblemFeatures: formatKotobaAteProblemFeatures,
  problemFeatureAxes: [],
  problemFeatureAxisDisplays: {},
});
