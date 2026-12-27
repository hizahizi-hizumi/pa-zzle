import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import { RecordedKotobaAteResult } from "@/app/game-integration/kotoba-ate/RecordedKotobaAteResult";
import { parseDifficultyLevel } from "@/games/difficulty";
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import {
  isKotobaAtePlayRecord,
  kotobaAtePlayRecordDefinition,
  restoreKotobaAteRecordedResult,
} from "@/games/kotoba-ate/play-record";
import {
  findKotobaAtePoolProblemFeatures,
  listKotobaAtePoolProblemIds,
} from "@/games/kotoba-ate/problem/problem-pool";
import { canSelectKotobaAteProblemById } from "@/games/kotoba-ate/problem-selection";
import { kotobaAtePictogram } from "@/games/kotoba-ate/ui/kotoba-ate-pictogram";
import { kotobaAtePlayRecordDisplay } from "@/games/kotoba-ate/ui/play-record-display";
import { formatKotobaAteProblemFeatures } from "@/games/kotoba-ate/ui/problem-features";

export const kotobaAteCatalogEntry = {
  id: kotobaAtePlayRecordDefinition.gameId,
  name: KOTOBA_ATE_DISPLAY_NAME,
  pictogram: kotobaAtePictogram,
  homePath: "/puzzles/kotoba-ate",
  playPath: "/puzzles/kotoba-ate/play/:problemId",
  playRecordDisplay: kotobaAtePlayRecordDisplay,
  recordProblemPlayTarget(record) {
    return isKotobaAtePlayRecord(record)
      ? resolveRecordProblemPlayTarget(
          parseDifficultyLevel(record.payload.difficulty),
          record.payload.problemIdentity,
          canSelectKotobaAteProblemById,
        )
      : null;
  },
  attemptProblemPlayTarget({ start }) {
    return resolveRecordProblemPlayTarget(
      parseDifficultyLevel(start.difficulty),
      start.problemIdentity,
      canSelectKotobaAteProblemById,
    );
  },
  listPoolProblemIds: listKotobaAtePoolProblemIds,
  hasRecordResult(record) {
    return restoreKotobaAteRecordedResult(record) !== null;
  },
  renderRecordResult(record, context) {
    const recorded = restoreKotobaAteRecordedResult(record);
    return recorded ? (
      <RecordedKotobaAteResult {...recorded} {...context} />
    ) : null;
  },
  describePoolProblem(difficulty, problemId) {
    const features = findKotobaAtePoolProblemFeatures(difficulty, problemId);
    return features ? formatKotobaAteProblemFeatures(features) : null;
  },
  problemFeatureFilter: createProblemFeatureFilter(
    findKotobaAtePoolProblemFeatures,
    [],
    {},
  ),
} satisfies GameCatalogEntry;
