import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { RecordedPackingPuzzleResult } from "@/app/game-integration/packing-puzzle/RecordedPackingPuzzleResult";
import { parseDifficultyLevel } from "@/games/difficulty";
import pictogramSvg from "@/games/packing-puzzle/assets/pictogram.svg?raw";
import pictogramShowcaseSvg from "@/games/packing-puzzle/assets/pictogram-showcase.svg?raw";
import { PACKING_PUZZLE_DISPLAY_NAME } from "@/games/packing-puzzle/display-name";
import {
  isPackingPuzzlePlayRecord,
  packingPuzzlePlayRecordDefinition,
  restorePackingPuzzleRecordedResult,
} from "@/games/packing-puzzle/play-record";
import {
  findPackingPuzzlePoolProblemFeatures,
  listPackingPuzzlePoolProblemIds,
  packingPuzzleProblemFeatureAxes,
} from "@/games/packing-puzzle/problem/problem-pool";
import { canSelectPackingPuzzleProblemById } from "@/games/packing-puzzle/problem-selection";
import { packingPuzzlePlayRecordDisplay } from "@/games/packing-puzzle/ui/play-record-display";
import {
  formatPackingPuzzleProblemFeatures,
  packingPuzzleProblemFeatureAxisDisplays,
} from "@/games/packing-puzzle/ui/problem-features";

export const packingPuzzleCatalogEntry = {
  id: packingPuzzlePlayRecordDefinition.gameId,
  name: PACKING_PUZZLE_DISPLAY_NAME,
  pictogramSvg,
  pictogramShowcaseSvg,
  homePath: "/puzzles/packing-puzzle",
  playPath: "/puzzles/packing-puzzle/play/:problemId",
  playRecordDisplay: packingPuzzlePlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isPackingPuzzlePlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectPackingPuzzleProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectPackingPuzzleProblemById,
    );
  },
  listPoolProblemIds: listPackingPuzzlePoolProblemIds,
  hasRecordResult(record) {
    return restorePackingPuzzleRecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restorePackingPuzzleRecordedResult(record);
    return recorded ? (
      <RecordedPackingPuzzleResult {...recorded} {...context} />
    ) : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findPackingPuzzlePoolProblemFeatures(
      difficulty,
      problemId,
    );
    return features ? formatPackingPuzzleProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findPackingPuzzlePoolProblemFeatures,
    packingPuzzleProblemFeatureAxes,
    packingPuzzleProblemFeatureAxisDisplays,
  ),
} satisfies GameCatalogEntry;
