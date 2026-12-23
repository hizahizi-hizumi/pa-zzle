import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { RecordedTentsResult } from "@/app/game-integration/tents/RecordedTentsResult";
import { parseDifficultyLevel } from "@/games/difficulty";
import pictogramSvg from "@/games/tents/assets/pictogram.svg?raw";
import pictogramShowcaseSvg from "@/games/tents/assets/pictogram-showcase.svg?raw";
import { TENTS_DISPLAY_NAME } from "@/games/tents/display-name";
import {
  isTentsPlayRecord,
  restoreTentsRecordedResult,
  tentsPlayRecordDefinition,
} from "@/games/tents/play-record";
import {
  findTentsPoolProblemFeatures,
  listTentsPoolProblemIds,
  tentsProblemFeatureAxes,
} from "@/games/tents/problem/problem-pool";
import { canSelectTentsProblemById } from "@/games/tents/problem-selection";
import { tentsPlayRecordDisplay } from "@/games/tents/ui/play-record-display";
import {
  formatTentsProblemFeatures,
  tentsProblemFeatureAxisDisplays,
} from "@/games/tents/ui/problem-features";

export const tentsCatalogEntry = {
  id: tentsPlayRecordDefinition.gameId,
  name: TENTS_DISPLAY_NAME,
  pictogramSvg,
  pictogramShowcaseSvg,
  homePath: "/puzzles/tents",
  playPath: "/puzzles/tents/play/:problemId",
  playRecordDisplay: tentsPlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isTentsPlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectTentsProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectTentsProblemById,
    );
  },
  listPoolProblemIds: listTentsPoolProblemIds,
  hasRecordResult(record) {
    return restoreTentsRecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restoreTentsRecordedResult(record);
    return recorded ? <RecordedTentsResult {...recorded} {...context} /> : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findTentsPoolProblemFeatures(difficulty, problemId);
    return features ? formatTentsProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findTentsPoolProblemFeatures,
    tentsProblemFeatureAxes,
    tentsProblemFeatureAxisDisplays,
  ),
} satisfies GameCatalogEntry;
