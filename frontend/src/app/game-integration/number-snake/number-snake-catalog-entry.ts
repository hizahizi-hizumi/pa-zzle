import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedNumberSnakeResult } from "@/app/game-integration/number-snake/RecordedNumberSnakeResult";
import {
  NUMBER_SNAKE_DISPLAY_NAME,
  NUMBER_SNAKE_DISPLAY_NAME_WORDS,
} from "@/games/number-snake/display-name";
import {
  isNumberSnakePlayRecord,
  restoreNumberSnakeRecordedResult,
} from "@/games/number-snake/play-record";
import {
  findNumberSnakePoolProblemFeatures,
  listNumberSnakePoolProblemIds,
  numberSnakeProblemFeatureAxes,
} from "@/games/number-snake/problem/problem-pool";
import { canSelectNumberSnakeProblemById } from "@/games/number-snake/problem-selection";
import { numberSnakePictogram } from "@/games/number-snake/ui/number-snake-pictogram";
import { numberSnakePlayRecordDisplay } from "@/games/number-snake/ui/play-record-display";
import {
  formatNumberSnakeProblemFeatures,
  numberSnakeProblemFeatureAxisDisplays,
} from "@/games/number-snake/ui/problem-features";

export const numberSnakeCatalogEntry = createGameCatalogEntry({
  name: NUMBER_SNAKE_DISPLAY_NAME,
  nameWords: NUMBER_SNAKE_DISPLAY_NAME_WORDS,
  pictogram: numberSnakePictogram,
  homePath: "/puzzles/number-snake",
  playRecordDisplay: numberSnakePlayRecordDisplay,
  isPlayRecord: isNumberSnakePlayRecord,
  canSelectProblemById: canSelectNumberSnakeProblemById,
  restoreRecordedResult: restoreNumberSnakeRecordedResult,
  RecordedResult: RecordedNumberSnakeResult,
  listPoolProblemIds: listNumberSnakePoolProblemIds,
  findPoolProblemFeatures: findNumberSnakePoolProblemFeatures,
  formatProblemFeatures: formatNumberSnakeProblemFeatures,
  problemFeatureAxes: numberSnakeProblemFeatureAxes,
  problemFeatureAxisDisplays: numberSnakeProblemFeatureAxisDisplays,
});
