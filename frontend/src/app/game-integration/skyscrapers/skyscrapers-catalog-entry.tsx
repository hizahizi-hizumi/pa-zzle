import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { RecordedSkyscrapersResult } from "@/app/game-integration/skyscrapers/RecordedSkyscrapersResult";
import { parseDifficultyLevel } from "@/games/difficulty";
import pictogramSvg from "@/games/skyscrapers/assets/pictogram.svg?raw";
import pictogramShowcaseSvg from "@/games/skyscrapers/assets/pictogram-showcase.svg?raw";
import { SKYSCRAPERS_DISPLAY_NAME } from "@/games/skyscrapers/display-name";
import {
  isSkyscrapersPlayRecord,
  restoreSkyscrapersRecordedResult,
  skyscrapersPlayRecordDefinition,
} from "@/games/skyscrapers/play-record";
import {
  findSkyscrapersPoolProblemFeatures,
  listSkyscrapersPoolProblemIds,
  skyscrapersProblemFeatureAxes,
} from "@/games/skyscrapers/problem/problem-pool";
import { canSelectSkyscrapersProblemById } from "@/games/skyscrapers/problem-selection";
import { skyscrapersPlayRecordDisplay } from "@/games/skyscrapers/ui/play-record-display";
import {
  formatSkyscrapersProblemFeatures,
  skyscrapersProblemFeatureAxisDisplays,
} from "@/games/skyscrapers/ui/problem-features";

export const skyscrapersCatalogEntry = {
  id: skyscrapersPlayRecordDefinition.gameId,
  name: SKYSCRAPERS_DISPLAY_NAME,
  pictogramSvg,
  pictogramShowcaseSvg,
  homePath: "/puzzles/skyscrapers",
  playPath: "/puzzles/skyscrapers/play/:problemId",
  playRecordDisplay: skyscrapersPlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isSkyscrapersPlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectSkyscrapersProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectSkyscrapersProblemById,
    );
  },
  listPoolProblemIds: listSkyscrapersPoolProblemIds,
  hasRecordResult(record) {
    return restoreSkyscrapersRecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restoreSkyscrapersRecordedResult(record);
    return recorded ? (
      <RecordedSkyscrapersResult {...recorded} {...context} />
    ) : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findSkyscrapersPoolProblemFeatures(difficulty, problemId);
    return features ? formatSkyscrapersProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findSkyscrapersPoolProblemFeatures,
    skyscrapersProblemFeatureAxes,
    skyscrapersProblemFeatureAxisDisplays,
  ),
} satisfies GameCatalogEntry;
