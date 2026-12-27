import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedMinesweeperResult } from "@/app/game-integration/minesweeper/RecordedMinesweeperResult";
import {
  MINESWEEPER_DISPLAY_NAME,
  MINESWEEPER_DISPLAY_NAME_WORDS,
} from "@/games/minesweeper/display-name";
import {
  isMinesweeperPlayRecord,
  restoreMinesweeperRecordedResult,
} from "@/games/minesweeper/play-record";
import {
  findMinesweeperPoolProblemFeatures,
  listMinesweeperPoolProblemIds,
  minesweeperProblemFeatureAxes,
} from "@/games/minesweeper/problem/problem-pool";
import { canSelectMinesweeperProblemById } from "@/games/minesweeper/problem-selection";
import { minesweeperPictogram } from "@/games/minesweeper/ui/minesweeper-pictogram";
import { minesweeperPlayRecordDisplay } from "@/games/minesweeper/ui/play-record-display";
import {
  formatMinesweeperProblemFeatures,
  minesweeperProblemFeatureAxisDisplays,
} from "@/games/minesweeper/ui/problem-features";

export const minesweeperCatalogEntry = createGameCatalogEntry({
  name: MINESWEEPER_DISPLAY_NAME,
  nameWords: MINESWEEPER_DISPLAY_NAME_WORDS,
  pictogram: minesweeperPictogram,
  homePath: "/puzzles/minesweeper",
  playRecordDisplay: minesweeperPlayRecordDisplay,
  isPlayRecord: isMinesweeperPlayRecord,
  canSelectProblemById: canSelectMinesweeperProblemById,
  restoreRecordedResult: restoreMinesweeperRecordedResult,
  RecordedResult: RecordedMinesweeperResult,
  listPoolProblemIds: listMinesweeperPoolProblemIds,
  findPoolProblemFeatures: findMinesweeperPoolProblemFeatures,
  formatProblemFeatures: formatMinesweeperProblemFeatures,
  problemFeatureAxes: minesweeperProblemFeatureAxes,
  problemFeatureAxisDisplays: minesweeperProblemFeatureAxisDisplays,
});
