import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { RecordedLightUpResult } from "@/app/game-integration/light-up/RecordedLightUpResult";
import { parseDifficultyLevel } from "@/games/difficulty";
import pictogramSvg from "@/games/light-up/assets/pictogram.svg?raw";
import pictogramShowcaseSvg from "@/games/light-up/assets/pictogram-showcase.svg?raw";
import { LIGHT_UP_DISPLAY_NAME } from "@/games/light-up/display-name";
import {
  isLightUpPlayRecord,
  lightUpPlayRecordDefinition,
  restoreLightUpRecordedResult,
} from "@/games/light-up/play-record";
import {
  findLightUpPoolProblemFeatures,
  lightUpProblemFeatureAxes,
  listLightUpPoolProblemIds,
} from "@/games/light-up/problem/problem-pool";
import { canSelectLightUpProblemById } from "@/games/light-up/problem-selection";
import { lightUpPlayRecordDisplay } from "@/games/light-up/ui/play-record-display";
import {
  formatLightUpProblemFeatures,
  lightUpProblemFeatureAxisDisplays,
} from "@/games/light-up/ui/problem-features";

export const lightUpCatalogEntry = {
  id: lightUpPlayRecordDefinition.gameId,
  name: LIGHT_UP_DISPLAY_NAME,
  pictogramSvg,
  pictogramShowcaseSvg,
  homePath: "/puzzles/light-up",
  playPath: "/puzzles/light-up/play/:problemId",
  playRecordDisplay: lightUpPlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isLightUpPlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectLightUpProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectLightUpProblemById,
    );
  },
  listPoolProblemIds: listLightUpPoolProblemIds,
  hasRecordResult(record) {
    return restoreLightUpRecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restoreLightUpRecordedResult(record);
    return recorded ? (
      <RecordedLightUpResult {...recorded} {...context} />
    ) : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findLightUpPoolProblemFeatures(difficulty, problemId);
    return features ? formatLightUpProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findLightUpPoolProblemFeatures,
    lightUpProblemFeatureAxes,
    lightUpProblemFeatureAxisDisplays,
  ),
} satisfies GameCatalogEntry;
