import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedSolitaireResult } from "@/app/game-integration/solitaire/RecordedSolitaireResult";
import silhouette from "@/games/solitaire/assets/silhouette.svg?raw";
import {
  isSolitairePlayRecord,
  restoreSolitaireRecordedResult,
} from "@/games/solitaire/play-record";
import {
  findSolitairePoolProblemFeatures,
  listSolitairePoolProblemIds,
  solitaireProblemFeatureAxes,
} from "@/games/solitaire/problem/problem-pool";
import { canSelectSolitaireProblemById } from "@/games/solitaire/problem-selection";
import { solitairePlayRecordDisplay } from "@/games/solitaire/ui/play-record-display";
import {
  formatSolitaireProblemFeatures,
  solitaireProblemFeatureAxisDisplays,
} from "@/games/solitaire/ui/problem-features";
import { solitaireGameIdentity } from "@/games/solitaire/ui/solitaire-game-identity";

export const solitaireCatalogEntry = createGameCatalogEntry({
  identity: solitaireGameIdentity,
  silhouette,
  searchWords: ["トランプ"],
  homePath: "/puzzles/solitaire",
  playRecordDisplay: solitairePlayRecordDisplay,
  isPlayRecord: isSolitairePlayRecord,
  canSelectProblemById: canSelectSolitaireProblemById,
  restoreRecordedResult: restoreSolitaireRecordedResult,
  RecordedResult: RecordedSolitaireResult,
  listPoolProblemIds: listSolitairePoolProblemIds,
  findPoolProblemFeatures: findSolitairePoolProblemFeatures,
  formatProblemFeatures: formatSolitaireProblemFeatures,
  problemFeatureAxes: solitaireProblemFeatureAxes,
  problemFeatureAxisDisplays: solitaireProblemFeatureAxisDisplays,
});
