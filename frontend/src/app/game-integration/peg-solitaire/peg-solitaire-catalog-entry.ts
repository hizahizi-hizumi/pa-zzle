import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedPegSolitaireResult } from "@/app/game-integration/peg-solitaire/RecordedPegSolitaireResult";
import silhouette from "@/games/peg-solitaire/assets/silhouette.svg?raw";
import {
  isPegSolitairePlayRecord,
  restorePegSolitaireRecordedResult,
} from "@/games/peg-solitaire/play-record";
import {
  findPegSolitairePoolProblemFeatures,
  listPegSolitairePoolProblemIds,
  pegSolitaireProblemFeatureAxes,
} from "@/games/peg-solitaire/problem/problem-pool";
import { canSelectPegSolitaireProblemById } from "@/games/peg-solitaire/problem-selection";
import { pegSolitaireGameIdentity } from "@/games/peg-solitaire/ui/peg-solitaire-game-identity";
import { pegSolitairePlayRecordDisplay } from "@/games/peg-solitaire/ui/play-record-display";
import {
  formatPegSolitaireProblemFeatures,
  pegSolitaireProblemFeatureAxisDisplays,
} from "@/games/peg-solitaire/ui/problem-features";

export const pegSolitaireCatalogEntry = createGameCatalogEntry({
  identity: pegSolitaireGameIdentity,
  silhouette,
  searchWords: ["ペグ・ソリティア", "ソリテール"],
  homePath: "/puzzles/peg-solitaire",
  playRecordDisplay: pegSolitairePlayRecordDisplay,
  isPlayRecord: isPegSolitairePlayRecord,
  canSelectProblemById: canSelectPegSolitaireProblemById,
  restoreRecordedResult: restorePegSolitaireRecordedResult,
  RecordedResult: RecordedPegSolitaireResult,
  listPoolProblemIds: listPegSolitairePoolProblemIds,
  findPoolProblemFeatures: findPegSolitairePoolProblemFeatures,
  formatProblemFeatures: formatPegSolitaireProblemFeatures,
  problemFeatureAxes: pegSolitaireProblemFeatureAxes,
  problemFeatureAxisDisplays: pegSolitaireProblemFeatureAxisDisplays,
});
