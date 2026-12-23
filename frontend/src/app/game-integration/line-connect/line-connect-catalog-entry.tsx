import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { RecordedLineConnectResult } from "@/app/game-integration/line-connect/RecordedLineConnectResult";
import { parseDifficultyLevel } from "@/games/difficulty";
import pictogramSvg from "@/games/line-connect/assets/pictogram.svg?raw";
import pictogramShowcaseSvg from "@/games/line-connect/assets/pictogram-showcase.svg?raw";
import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import {
  isLineConnectPlayRecord,
  lineConnectPlayRecordDefinition,
  restoreLineConnectRecordedResult,
} from "@/games/line-connect/play-record";
import {
  findLineConnectPoolProblemFeatures,
  lineConnectProblemFeatureAxes,
  listLineConnectPoolProblemIds,
} from "@/games/line-connect/problem/problem-pool";
import { canSelectLineConnectProblemById } from "@/games/line-connect/problem-selection";
import { lineConnectPlayRecordDisplay } from "@/games/line-connect/ui/play-record-display";
import {
  formatLineConnectProblemFeatures,
  lineConnectProblemFeatureAxisDisplays,
} from "@/games/line-connect/ui/problem-features";

export const lineConnectCatalogEntry = {
  id: lineConnectPlayRecordDefinition.gameId,
  name: LINE_CONNECT_DISPLAY_NAME,
  pictogramSvg,
  pictogramShowcaseSvg,
  homePath: "/puzzles/line-connect",
  playPath: "/puzzles/line-connect/play/:problemId",
  playRecordDisplay: lineConnectPlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isLineConnectPlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectLineConnectProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectLineConnectProblemById,
    );
  },
  listPoolProblemIds: listLineConnectPoolProblemIds,
  hasRecordResult(record) {
    return restoreLineConnectRecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restoreLineConnectRecordedResult(record);
    return recorded ? (
      <RecordedLineConnectResult {...recorded} {...context} />
    ) : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findLineConnectPoolProblemFeatures(difficulty, problemId);
    return features ? formatLineConnectProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findLineConnectPoolProblemFeatures,
    lineConnectProblemFeatureAxes,
    lineConnectProblemFeatureAxisDisplays,
  ),
} satisfies GameCatalogEntry;
