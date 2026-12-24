import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { RecordedMake24Result } from "@/app/game-integration/make-24/RecordedMake24Result";
import { parseDifficultyLevel } from "@/games/difficulty";
import pictogramSvg from "@/games/make-24/assets/pictogram.svg?raw";
import pictogramShowcaseSvg from "@/games/make-24/assets/pictogram-showcase.svg?raw";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import {
  isMake24PlayRecord,
  make24PlayRecordDefinition,
  restoreMake24RecordedResult,
} from "@/games/make-24/play-record";
import {
  findMake24PoolProblemFeatures,
  listMake24PoolProblemIds,
  make24ProblemFeatureAxes,
} from "@/games/make-24/problem/problem-pool";
import { canSelectMake24ProblemById } from "@/games/make-24/problem-selection";
import { make24PlayRecordDisplay } from "@/games/make-24/ui/play-record-display";
import {
  formatMake24ProblemFeatures,
  make24ProblemFeatureAxisDisplays,
} from "@/games/make-24/ui/problem-features";

export const make24CatalogEntry = {
  id: make24PlayRecordDefinition.gameId,
  name: MAKE_24_DISPLAY_NAME,
  pictogramSvg,
  pictogramShowcaseSvg,
  homePath: "/puzzles/make-24",
  playPath: "/puzzles/make-24/play/:problemId",
  playRecordDisplay: make24PlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isMake24PlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectMake24ProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectMake24ProblemById,
    );
  },
  listPoolProblemIds: listMake24PoolProblemIds,
  hasRecordResult(record) {
    return restoreMake24RecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restoreMake24RecordedResult(record);
    return recorded ? (
      <RecordedMake24Result {...recorded} {...context} />
    ) : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findMake24PoolProblemFeatures(difficulty, problemId);
    return features ? formatMake24ProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findMake24PoolProblemFeatures,
    make24ProblemFeatureAxes,
    make24ProblemFeatureAxisDisplays,
  ),
} satisfies GameCatalogEntry;
