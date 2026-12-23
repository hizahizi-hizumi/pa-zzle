import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { RecordedShikakuResult } from "@/app/game-integration/shikaku/RecordedShikakuResult";
import { parseDifficultyLevel } from "@/games/difficulty";
import pictogramSvg from "@/games/shikaku/assets/pictogram.svg?raw";
import pictogramShowcaseSvg from "@/games/shikaku/assets/pictogram-showcase.svg?raw";
import { SHIKAKU_DISPLAY_NAME } from "@/games/shikaku/display-name";
import {
  isShikakuPlayRecord,
  restoreShikakuRecordedResult,
  shikakuPlayRecordDefinition,
} from "@/games/shikaku/play-record";
import {
  findShikakuPoolProblemFeatures,
  listShikakuPoolProblemIds,
  shikakuProblemFeatureAxes,
} from "@/games/shikaku/problem/problem-pool";
import { canSelectShikakuProblemById } from "@/games/shikaku/problem-selection";
import { shikakuPlayRecordDisplay } from "@/games/shikaku/ui/play-record-display";
import {
  formatShikakuProblemFeatures,
  shikakuProblemFeatureAxisDisplays,
} from "@/games/shikaku/ui/problem-features";

export const shikakuCatalogEntry = {
  id: shikakuPlayRecordDefinition.gameId,
  name: SHIKAKU_DISPLAY_NAME,
  pictogramSvg,
  pictogramShowcaseSvg,
  homePath: "/puzzles/shikaku",
  playPath: "/puzzles/shikaku/play/:problemId",
  playRecordDisplay: shikakuPlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isShikakuPlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectShikakuProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectShikakuProblemById,
    );
  },
  listPoolProblemIds: listShikakuPoolProblemIds,
  hasRecordResult(record) {
    return restoreShikakuRecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restoreShikakuRecordedResult(record);
    return recorded ? (
      <RecordedShikakuResult {...recorded} {...context} />
    ) : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findShikakuPoolProblemFeatures(difficulty, problemId);
    return features ? formatShikakuProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findShikakuPoolProblemFeatures,
    shikakuProblemFeatureAxes,
    shikakuProblemFeatureAxisDisplays,
  ),
} satisfies GameCatalogEntry;
