import type { ProblemId, ProblemIdentity } from "@pa-zzle/shared/problem-id";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import type { ComponentType } from "react";
import {
  createProblemFeatureFilter,
  type GameCatalogEntry,
  type RecordResultContext,
  resolveRecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import type { GameIdentity } from "@/components/game-identity";
import type {
  ProblemFeature,
  ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import { type DifficultyLevel, parseDifficultyLevel } from "@/games/difficulty";
import type { ProblemFeatureAxis } from "@/games/problem-feature";

type ReplayablePlayRecord = PlayRecord & {
  payload: { difficulty: string; problemIdentity: ProblemIdentity };
};

type GameCatalogEntrySource<
  RecordedResult extends object,
  Features,
  AxisId extends string,
> = Pick<
  GameCatalogEntry,
  | "nameWords"
  | "silhouette"
  | "searchWords"
  | "homePath"
  | "synchronousProblemNavigation"
  | "preloadProblemPool"
  | "playRecordDisplay"
  | "listPoolProblemIds"
> & {
  identity: GameIdentity;
  isPlayRecord: (record: PlayRecord) => record is ReplayablePlayRecord;
  canSelectProblemById: (
    difficulty: DifficultyLevel,
    problemId: ProblemId,
  ) => boolean;
  restoreRecordedResult: (record: PlayRecord) => RecordedResult | null;
  RecordedResult: ComponentType<RecordedResult & RecordResultContext>;
  findPoolProblemFeatures: (
    difficulty: DifficultyLevel,
    problemId: ProblemId,
  ) => Features | null;
  formatProblemFeatures: (features: Features) => readonly ProblemFeature[];
  problemFeatureAxes: readonly ProblemFeatureAxis<Features, AxisId>[];
  problemFeatureAxisDisplays: Readonly<
    Record<AxisId, ProblemFeatureAxisDisplay>
  >;
};

export function createGameCatalogEntry<
  RecordedResult extends object,
  Features,
  AxisId extends string,
>({
  identity,
  isPlayRecord,
  canSelectProblemById,
  restoreRecordedResult,
  RecordedResult,
  findPoolProblemFeatures,
  formatProblemFeatures,
  problemFeatureAxes,
  problemFeatureAxisDisplays,
  ...entry
}: GameCatalogEntrySource<RecordedResult, Features, AxisId>): GameCatalogEntry {
  return {
    ...entry,
    name: identity.name,
    pictogram: identity,
    id: entry.playRecordDisplay.definition.gameId,
    recordProblemPlayTarget(record) {
      return isPlayRecord(record)
        ? resolveRecordProblemPlayTarget(
            parseDifficultyLevel(record.payload.difficulty),
            record.payload.problemIdentity,
            canSelectProblemById,
          )
        : null;
    },
    attemptProblemPlayTarget({ start }) {
      return resolveRecordProblemPlayTarget(
        parseDifficultyLevel(start.difficulty),
        start.problemIdentity,
        canSelectProblemById,
      );
    },
    renderRecordResult(record, context) {
      const recorded = restoreRecordedResult(record);
      return recorded ? <RecordedResult {...recorded} {...context} /> : null;
    },
    describePoolProblem(difficulty, problemId) {
      const features = findPoolProblemFeatures(difficulty, problemId);
      return features ? formatProblemFeatures(features) : null;
    },
    problemFeatureFilter: createProblemFeatureFilter(
      findPoolProblemFeatures,
      problemFeatureAxes,
      problemFeatureAxisDisplays,
    ),
  };
}
