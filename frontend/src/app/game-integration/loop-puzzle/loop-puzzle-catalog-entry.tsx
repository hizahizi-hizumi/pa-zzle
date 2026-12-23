import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { RecordedLoopPuzzleResult } from "@/app/game-integration/loop-puzzle/RecordedLoopPuzzleResult";
import { parseDifficultyLevel } from "@/games/difficulty";
import pictogramSvg from "@/games/loop-puzzle/assets/pictogram.svg?raw";
import pictogramShowcaseSvg from "@/games/loop-puzzle/assets/pictogram-showcase.svg?raw";
import { LOOP_PUZZLE_DISPLAY_NAME } from "@/games/loop-puzzle/display-name";
import {
  isLoopPuzzlePlayRecord,
  loopPuzzlePlayRecordDefinition,
  restoreLoopPuzzleRecordedResult,
} from "@/games/loop-puzzle/play-record";
import {
  findLoopPuzzlePoolProblemFeatures,
  listLoopPuzzlePoolProblemIds,
  loopPuzzleProblemFeatureAxes,
} from "@/games/loop-puzzle/problem/problem-pool";
import { canSelectLoopPuzzleProblemById } from "@/games/loop-puzzle/problem-selection";
import { loopPuzzlePlayRecordDisplay } from "@/games/loop-puzzle/ui/play-record-display";
import {
  formatLoopPuzzleProblemFeatures,
  loopPuzzleProblemFeatureAxisDisplays,
} from "@/games/loop-puzzle/ui/problem-features";

export const loopPuzzleCatalogEntry = {
  id: loopPuzzlePlayRecordDefinition.gameId,
  name: LOOP_PUZZLE_DISPLAY_NAME,
  pictogramSvg,
  pictogramShowcaseSvg,
  homePath: "/puzzles/loop-puzzle",
  playPath: "/puzzles/loop-puzzle/play/:problemId",
  playRecordDisplay: loopPuzzlePlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isLoopPuzzlePlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectLoopPuzzleProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectLoopPuzzleProblemById,
    );
  },
  listPoolProblemIds: listLoopPuzzlePoolProblemIds,
  hasRecordResult(record) {
    return restoreLoopPuzzleRecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restoreLoopPuzzleRecordedResult(record);
    return recorded ? (
      <RecordedLoopPuzzleResult {...recorded} {...context} />
    ) : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findLoopPuzzlePoolProblemFeatures(difficulty, problemId);
    return features ? formatLoopPuzzleProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findLoopPuzzlePoolProblemFeatures,
    loopPuzzleProblemFeatureAxes,
    loopPuzzleProblemFeatureAxisDisplays,
  ),
} satisfies GameCatalogEntry;
