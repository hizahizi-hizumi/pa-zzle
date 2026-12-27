import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { RecordedHakoiriMusumeResult } from "@/app/game-integration/hakoiri-musume/RecordedHakoiriMusumeResult";
import { parseDifficultyLevel } from "@/games/difficulty";
import { HAKOIRI_MUSUME_DISPLAY_NAME } from "@/games/hakoiri-musume/display-name";
import {
  hakoiriMusumePlayRecordDefinition,
  isHakoiriMusumePlayRecord,
  restoreHakoiriMusumeRecordedResult,
} from "@/games/hakoiri-musume/play-record";
import {
  findHakoiriMusumePoolProblemFeatures,
  hakoiriMusumeProblemFeatureAxes,
  listHakoiriMusumePoolProblemIds,
} from "@/games/hakoiri-musume/problem/problem-pool";
import { canSelectHakoiriMusumeProblemById } from "@/games/hakoiri-musume/problem-selection";
import { hakoiriMusumePictogram } from "@/games/hakoiri-musume/ui/hakoiri-musume-pictogram";
import { hakoiriMusumePlayRecordDisplay } from "@/games/hakoiri-musume/ui/play-record-display";
import {
  formatHakoiriMusumeProblemFeatures,
  hakoiriMusumeProblemFeatureAxisDisplays,
} from "@/games/hakoiri-musume/ui/problem-features";

export const hakoiriMusumeCatalogEntry = {
  id: hakoiriMusumePlayRecordDefinition.gameId,
  name: HAKOIRI_MUSUME_DISPLAY_NAME,
  pictogram: hakoiriMusumePictogram,
  homePath: "/puzzles/hakoiri-musume",
  playPath: "/puzzles/hakoiri-musume/play/:problemId",
  playRecordDisplay: hakoiriMusumePlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isHakoiriMusumePlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectHakoiriMusumeProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectHakoiriMusumeProblemById,
    );
  },
  listPoolProblemIds: listHakoiriMusumePoolProblemIds,
  hasRecordResult(record) {
    return restoreHakoiriMusumeRecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restoreHakoiriMusumeRecordedResult(record);
    return recorded ? (
      <RecordedHakoiriMusumeResult {...recorded} {...context} />
    ) : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findHakoiriMusumePoolProblemFeatures(
      difficulty,
      problemId,
    );
    return features ? formatHakoiriMusumeProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findHakoiriMusumePoolProblemFeatures,
    hakoiriMusumeProblemFeatureAxes,
    hakoiriMusumeProblemFeatureAxisDisplays,
  ),
} satisfies GameCatalogEntry;
