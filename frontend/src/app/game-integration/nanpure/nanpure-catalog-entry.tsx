import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { RecordedNanpureResult } from "@/app/game-integration/nanpure/RecordedNanpureResult";
import { parseDifficultyLevel } from "@/games/difficulty";
import { NANPURE_DISPLAY_NAME } from "@/games/nanpure/display-name";
import {
  isNanpurePlayRecord,
  nanpurePlayRecordDefinition,
  restoreNanpureRecordedResult,
} from "@/games/nanpure/play-record";
import {
  findNanpurePoolProblemFeatures,
  listNanpurePoolProblemIds,
  nanpureProblemFeatureAxes,
} from "@/games/nanpure/problem/problem-pool";
import { canSelectNanpureProblemById } from "@/games/nanpure/problem-selection";
import { nanpurePictogram } from "@/games/nanpure/ui/nanpure-pictogram";
import { nanpurePlayRecordDisplay } from "@/games/nanpure/ui/play-record-display";
import {
  formatNanpureProblemFeatures,
  nanpureProblemFeatureAxisDisplays,
} from "@/games/nanpure/ui/problem-features";

export const nanpureCatalogEntry = {
  id: nanpurePlayRecordDefinition.gameId,
  name: NANPURE_DISPLAY_NAME,
  pictogram: nanpurePictogram,
  homePath: "/puzzles/nanpure",
  playPath: "/puzzles/nanpure/play/:problemId",
  playRecordDisplay: nanpurePlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isNanpurePlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectNanpureProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectNanpureProblemById,
    );
  },
  listPoolProblemIds: listNanpurePoolProblemIds,
  hasRecordResult(record) {
    return restoreNanpureRecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restoreNanpureRecordedResult(record);
    return recorded ? (
      <RecordedNanpureResult {...recorded} {...context} />
    ) : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findNanpurePoolProblemFeatures(difficulty, problemId);
    return features ? formatNanpureProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findNanpurePoolProblemFeatures,
    nanpureProblemFeatureAxes,
    nanpureProblemFeatureAxisDisplays,
  ),
} satisfies GameCatalogEntry;
