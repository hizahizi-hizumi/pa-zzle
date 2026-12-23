import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { RecordedNumberSnakeResult } from "@/app/game-integration/number-snake/RecordedNumberSnakeResult";
import { parseDifficultyLevel } from "@/games/difficulty";
import pictogramSvg from "@/games/number-snake/assets/pictogram.svg?raw";
import pictogramShowcaseSvg from "@/games/number-snake/assets/pictogram-showcase.svg?raw";
import { NUMBER_SNAKE_DISPLAY_NAME } from "@/games/number-snake/display-name";
import {
  isNumberSnakePlayRecord,
  numberSnakePlayRecordDefinition,
  restoreNumberSnakeRecordedResult,
} from "@/games/number-snake/play-record";
import {
  findNumberSnakePoolProblemFeatures,
  listNumberSnakePoolProblemIds,
  numberSnakeProblemFeatureAxes,
} from "@/games/number-snake/problem/problem-pool";
import { canSelectNumberSnakeProblemById } from "@/games/number-snake/problem-selection";
import { numberSnakePlayRecordDisplay } from "@/games/number-snake/ui/play-record-display";
import {
  formatNumberSnakeProblemFeatures,
  numberSnakeProblemFeatureAxisDisplays,
} from "@/games/number-snake/ui/problem-features";

export const numberSnakeCatalogEntry = {
  id: numberSnakePlayRecordDefinition.gameId,
  name: NUMBER_SNAKE_DISPLAY_NAME,
  pictogramSvg,
  pictogramShowcaseSvg,
  homePath: "/puzzles/number-snake",
  playPath: "/puzzles/number-snake/play/:problemId",
  playRecordDisplay: numberSnakePlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isNumberSnakePlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectNumberSnakeProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectNumberSnakeProblemById,
    );
  },
  listPoolProblemIds: listNumberSnakePoolProblemIds,
  hasRecordResult(record) {
    return restoreNumberSnakeRecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restoreNumberSnakeRecordedResult(record);
    return recorded ? (
      <RecordedNumberSnakeResult {...recorded} {...context} />
    ) : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findNumberSnakePoolProblemFeatures(difficulty, problemId);
    return features ? formatNumberSnakeProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findNumberSnakePoolProblemFeatures,
    numberSnakeProblemFeatureAxes,
    numberSnakeProblemFeatureAxisDisplays,
  ),
} satisfies GameCatalogEntry;
