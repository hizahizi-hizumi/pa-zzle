import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedMinesweeperResult } from "@/app/game-integration/minesweeper/RecordedMinesweeperResult";
import silhouette from "@/games/minesweeper/assets/silhouette.svg?raw";
import { MINESWEEPER_DISPLAY_NAME_WORDS } from "@/games/minesweeper/display-name";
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
import { minesweeperGameIdentity } from "@/games/minesweeper/ui/minesweeper-game-identity";
import { minesweeperPlayRecordDisplay } from "@/games/minesweeper/ui/play-record-display";
import {
  formatMinesweeperProblemFeatures,
  minesweeperProblemFeatureAxisDisplays,
} from "@/games/minesweeper/ui/problem-features";

export const minesweeperCatalogEntry = createGameCatalogEntry({
  identity: minesweeperGameIdentity,
  silhouette,
  searchWords: ["地雷", "じらい"],
  nameWords: MINESWEEPER_DISPLAY_NAME_WORDS,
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
