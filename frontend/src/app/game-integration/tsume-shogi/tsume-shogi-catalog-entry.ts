import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedTsumeShogiResult } from "@/app/game-integration/tsume-shogi/RecordedTsumeShogiResult";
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
import { tsumeShogiGameIdentity } from "@/games/tsume-shogi/ui/tsume-shogi-game-identity";

export const tsumeShogiCatalogEntry = createGameCatalogEntry({
  identity: tsumeShogiGameIdentity,
  homePath: "/puzzles/tsume-shogi",
  synchronousProblemNavigation: true,
  preloadProblemPool() {
    // 読み込めなくても知らせず、プレイ画面を開いたときに読み込み直す。
    loadTsumeShogiProblemPool().catch(() => {});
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
