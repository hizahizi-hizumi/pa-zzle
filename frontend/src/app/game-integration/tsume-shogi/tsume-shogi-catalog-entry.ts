import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedTsumeShogiResult } from "@/app/game-integration/tsume-shogi/RecordedTsumeShogiResult";
import { TSUME_SHOGI_DISPLAY_NAME } from "@/games/tsume-shogi/display-name";
import {
  isTsumeShogiPlayRecord,
  restoreTsumeShogiRecordedResult,
} from "@/games/tsume-shogi/play-record";
import {
  findTsumeShogiPoolProblemFeatures,
  listTsumeShogiPoolProblemIds,
  loadTsumeShogiProblemPool,
  tsumeShogiProblemFeatureAxes,
} from "@/games/tsume-shogi/problem/problem-pool";
import { canSelectTsumeShogiProblemById } from "@/games/tsume-shogi/problem-selection";
import { tsumeShogiPlayRecordDisplay } from "@/games/tsume-shogi/ui/play-record-display";
import {
  formatTsumeShogiProblemFeatures,
  tsumeShogiProblemFeatureAxisDisplays,
} from "@/games/tsume-shogi/ui/problem-features";
import { tsumeShogiPictogram } from "@/games/tsume-shogi/ui/tsume-shogi-pictogram";

export const tsumeShogiCatalogEntry = createGameCatalogEntry({
  name: TSUME_SHOGI_DISPLAY_NAME,
  pictogram: tsumeShogiPictogram,
  homePath: "/puzzles/tsume-shogi",
  synchronousProblemNavigation: true,
  preloadProblemPool() {
    // 読み込めなくても知らせず、プレイ画面を開いたときに読み込み直す。
    loadTsumeShogiProblemPool().catch(function ignorePreloadFailure() {});
  },
  playRecordDisplay: tsumeShogiPlayRecordDisplay,
  isPlayRecord: isTsumeShogiPlayRecord,
  canSelectProblemById: canSelectTsumeShogiProblemById,
  restoreRecordedResult: restoreTsumeShogiRecordedResult,
  RecordedResult: RecordedTsumeShogiResult,
  listPoolProblemIds: listTsumeShogiPoolProblemIds,
  findPoolProblemFeatures: findTsumeShogiPoolProblemFeatures,
  formatProblemFeatures: formatTsumeShogiProblemFeatures,
  problemFeatureAxes: tsumeShogiProblemFeatureAxes,
  problemFeatureAxisDisplays: tsumeShogiProblemFeatureAxisDisplays,
});
