import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { RecordedPearlLoopResult } from "@/app/game-integration/pearl-loop/RecordedPearlLoopResult";
import { parseDifficultyLevel } from "@/games/difficulty";
import pictogramSvg from "@/games/pearl-loop/assets/pictogram.svg?raw";
import pictogramShowcaseSvg from "@/games/pearl-loop/assets/pictogram-showcase.svg?raw";
import { PEARL_LOOP_DISPLAY_NAME } from "@/games/pearl-loop/display-name";
import {
  isPearlLoopPlayRecord,
  pearlLoopPlayRecordDefinition,
  restorePearlLoopRecordedResult,
} from "@/games/pearl-loop/play-record";
import {
  findPearlLoopPoolProblemFeatures,
  listPearlLoopPoolProblemIds,
  pearlLoopProblemFeatureAxes,
} from "@/games/pearl-loop/problem/problem-pool";
import { canSelectPearlLoopProblemById } from "@/games/pearl-loop/problem-selection";
import { pearlLoopPlayRecordDisplay } from "@/games/pearl-loop/ui/play-record-display";
import {
  formatPearlLoopProblemFeatures,
  pearlLoopProblemFeatureAxisDisplays,
} from "@/games/pearl-loop/ui/problem-features";

export const pearlLoopCatalogEntry = {
  id: pearlLoopPlayRecordDefinition.gameId,
  name: PEARL_LOOP_DISPLAY_NAME,
  pictogramSvg,
  pictogramShowcaseSvg,
  homePath: "/puzzles/pearl-loop",
  playPath: "/puzzles/pearl-loop/play/:problemId",
  playRecordDisplay: pearlLoopPlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isPearlLoopPlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectPearlLoopProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectPearlLoopProblemById,
    );
  },
  listPoolProblemIds: listPearlLoopPoolProblemIds,
  hasRecordResult(record) {
    return restorePearlLoopRecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restorePearlLoopRecordedResult(record);
    return recorded ? (
      <RecordedPearlLoopResult {...recorded} {...context} />
    ) : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findPearlLoopPoolProblemFeatures(difficulty, problemId);
    return features ? formatPearlLoopProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findPearlLoopPoolProblemFeatures,
    pearlLoopProblemFeatureAxes,
    pearlLoopProblemFeatureAxisDisplays,
  ),
} satisfies GameCatalogEntry;
