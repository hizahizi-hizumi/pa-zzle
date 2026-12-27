import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedMake24Result } from "@/app/game-integration/make-24/RecordedMake24Result";
import silhouette from "@/games/make-24/assets/silhouette.svg?raw";
import {
  isMake24PlayRecord,
  restoreMake24RecordedResult,
} from "@/games/make-24/play-record";
import {
  findMake24PoolProblemFeatures,
  listMake24PoolProblemIds,
  make24ProblemFeatureAxes,
} from "@/games/make-24/problem/problem-pool";
import { canSelectMake24ProblemById } from "@/games/make-24/problem-selection";
import { make24GameIdentity } from "@/games/make-24/ui/make-24-game-identity";
import { make24PlayRecordDisplay } from "@/games/make-24/ui/play-record-display";
import {
  formatMake24ProblemFeatures,
  make24ProblemFeatureAxisDisplays,
} from "@/games/make-24/ui/problem-features";

export const make24CatalogEntry = createGameCatalogEntry({
  identity: make24GameIdentity,
  silhouette,
  searchWords: [
    "make24",
    "メイクにじゅうよん",
    "計算",
    "数字",
    "すうじ",
    "けいさん",
  ],
  homePath: "/puzzles/make-24",
  playRecordDisplay: make24PlayRecordDisplay,
  isPlayRecord: isMake24PlayRecord,
  canSelectProblemById: canSelectMake24ProblemById,
  restoreRecordedResult: restoreMake24RecordedResult,
  RecordedResult: RecordedMake24Result,
  listPoolProblemIds: listMake24PoolProblemIds,
  findPoolProblemFeatures: findMake24PoolProblemFeatures,
  formatProblemFeatures: formatMake24ProblemFeatures,
  problemFeatureAxes: make24ProblemFeatureAxes,
  problemFeatureAxisDisplays: make24ProblemFeatureAxisDisplays,
});
