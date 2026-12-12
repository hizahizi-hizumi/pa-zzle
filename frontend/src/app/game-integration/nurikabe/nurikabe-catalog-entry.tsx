import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { RecordedNurikabeResult } from "@/app/game-integration/nurikabe/RecordedNurikabeResult";
import { parseDifficultyLevel } from "@/games/difficulty";
import pictogramSvg from "@/games/nurikabe/assets/pictogram.svg?raw";
import pictogramShowcaseSvg from "@/games/nurikabe/assets/pictogram-showcase.svg?raw";
import { NURIKABE_DISPLAY_NAME } from "@/games/nurikabe/display-name";
import {
  isNurikabePlayRecord,
  nurikabePlayRecordDefinition,
  restoreNurikabeRecordedResult,
} from "@/games/nurikabe/play-record";
import {
  findNurikabePoolProblemFeatures,
  listNurikabePoolProblemIds,
  nurikabeProblemFeatureAxes,
} from "@/games/nurikabe/problem/problem-pool";
import { canSelectNurikabeProblemById } from "@/games/nurikabe/problem-selection";
import { nurikabePlayRecordDisplay } from "@/games/nurikabe/ui/play-record-display";
import {
  formatNurikabeProblemFeatures,
  nurikabeProblemFeatureAxisDisplays,
} from "@/games/nurikabe/ui/problem-features";

export const nurikabeCatalogEntry = {
  id: nurikabePlayRecordDefinition.gameId,
  name: NURIKABE_DISPLAY_NAME,
  pictogramSvg,
  pictogramShowcaseSvg,
  homePath: "/puzzles/nurikabe",
  playPath: "/puzzles/nurikabe/play/:problemId",
  playRecordDisplay: nurikabePlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isNurikabePlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectNurikabeProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectNurikabeProblemById,
    );
  },
  listPoolProblemIds: listNurikabePoolProblemIds,
  hasRecordResult(record) {
    return restoreNurikabeRecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restoreNurikabeRecordedResult(record);
    return recorded ? (
      <RecordedNurikabeResult {...recorded} {...context} />
    ) : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findNurikabePoolProblemFeatures(difficulty, problemId);
    return features ? formatNurikabeProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findNurikabePoolProblemFeatures,
    nurikabeProblemFeatureAxes,
    nurikabeProblemFeatureAxisDisplays,
  ),
} satisfies GameCatalogEntry;
