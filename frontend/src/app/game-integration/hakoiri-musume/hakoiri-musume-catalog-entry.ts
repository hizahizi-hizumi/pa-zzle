import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedHakoiriMusumeResult } from "@/app/game-integration/hakoiri-musume/RecordedHakoiriMusumeResult";
import silhouette from "@/games/hakoiri-musume/assets/silhouette.svg?raw";
import {
  isHakoiriMusumePlayRecord,
  restoreHakoiriMusumeRecordedResult,
} from "@/games/hakoiri-musume/play-record";
import {
  findHakoiriMusumePoolProblemFeatures,
  hakoiriMusumeProblemFeatureAxes,
  listHakoiriMusumePoolProblemIds,
} from "@/games/hakoiri-musume/problem/problem-pool";
import { canSelectHakoiriMusumeProblemById } from "@/games/hakoiri-musume/problem-selection";
import { hakoiriMusumeGameIdentity } from "@/games/hakoiri-musume/ui/hakoiri-musume-game-identity";
import { hakoiriMusumePlayRecordDisplay } from "@/games/hakoiri-musume/ui/play-record-display";
import {
  formatHakoiriMusumeProblemFeatures,
  hakoiriMusumeProblemFeatureAxisDisplays,
} from "@/games/hakoiri-musume/ui/problem-features";

export const hakoiriMusumeCatalogEntry = createGameCatalogEntry({
  identity: hakoiriMusumeGameIdentity,
  silhouette,
  searchWords: ["はこいりむすめ"],
  homePath: "/puzzles/hakoiri-musume",
  playRecordDisplay: hakoiriMusumePlayRecordDisplay,
  isPlayRecord: isHakoiriMusumePlayRecord,
  canSelectProblemById: canSelectHakoiriMusumeProblemById,
  restoreRecordedResult: restoreHakoiriMusumeRecordedResult,
  RecordedResult: RecordedHakoiriMusumeResult,
  listPoolProblemIds: listHakoiriMusumePoolProblemIds,
  findPoolProblemFeatures: findHakoiriMusumePoolProblemFeatures,
  formatProblemFeatures: formatHakoiriMusumeProblemFeatures,
  problemFeatureAxes: hakoiriMusumeProblemFeatureAxes,
  problemFeatureAxisDisplays: hakoiriMusumeProblemFeatureAxisDisplays,
});
