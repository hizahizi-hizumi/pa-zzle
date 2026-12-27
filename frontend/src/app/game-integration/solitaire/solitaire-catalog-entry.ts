import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedSolitaireResult } from "@/app/game-integration/solitaire/RecordedSolitaireResult";
import { SOLITAIRE_DISPLAY_NAME } from "@/games/solitaire/display-name";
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
import { solitairePictogram } from "@/games/solitaire/ui/solitaire-pictogram";

export const solitaireCatalogEntry = createGameCatalogEntry({
  name: SOLITAIRE_DISPLAY_NAME,
  pictogram: solitairePictogram,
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
