import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedKotobaAteResult } from "@/app/game-integration/kotoba-ate/RecordedKotobaAteResult";
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import {
  isKotobaAtePlayRecord,
  restoreKotobaAteRecordedResult,
} from "@/games/kotoba-ate/play-record";
import {
  findKotobaAtePoolProblemFeatures,
  listKotobaAtePoolProblemIds,
} from "@/games/kotoba-ate/problem/problem-pool";
import { canSelectKotobaAteProblemById } from "@/games/kotoba-ate/problem-selection";
import { kotobaAtePictogram } from "@/games/kotoba-ate/ui/kotoba-ate-pictogram";
import { kotobaAtePlayRecordDisplay } from "@/games/kotoba-ate/ui/play-record-display";
import { formatKotobaAteProblemFeatures } from "@/games/kotoba-ate/ui/problem-features";

export const kotobaAteCatalogEntry = createGameCatalogEntry({
  name: KOTOBA_ATE_DISPLAY_NAME,
  pictogram: kotobaAtePictogram,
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
