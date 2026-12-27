import type { PlayRecord } from "@pa-zzle/shared/records/play-record";

export type PersonalBestMetricDefinition<MetricId extends string = string> = {
  id: MetricId;
  direction: "higher" | "lower";
  getValue: (record: PlayRecord) => number | null;
};

export const PLAY_SCORE_METRIC_ID = "play-score";

export type PlayRecordClearPerformance = {
  elapsedMs: number;
  moves?: { completionMoveCount: number; optimalMoveCount: number };
  mistakeCount?: number;
};

export type PlayRecordDefinition<MetricId extends string = string> = {
  gameId: string;
  isRecord: (record: PlayRecord) => boolean;
  getComparisonKey: (record: PlayRecord) => string | null;
  personalBestMetrics: readonly PersonalBestMetricDefinition<MetricId>[];
  getClearPerformance: (
    record: PlayRecord,
  ) => PlayRecordClearPerformance | null;
};

type ReadablePlayRecord = PlayRecord & {
  payload: { difficulty: string; performance: { elapsedMs: number } };
};

export function createPlayRecordValueReader<
  GameRecord extends PlayRecord,
  Value,
>(
  isReadable: (record: PlayRecord) => record is GameRecord,
  readValue: (record: GameRecord) => Value,
): (record: PlayRecord) => Value | null {
  return (record) => (isReadable(record) ? readValue(record) : null);
}

type PlayRecordDefinitionSource<
  GameRecord extends ReadablePlayRecord,
  AdditionalMetricId extends string,
> = {
  gameId: string;
  isRecord: (record: PlayRecord) => record is GameRecord;
  getScore: (record: PlayRecord) => number | null;
  getTimeDelta: (record: PlayRecord) => number | null;
  additionalMetrics?: readonly PersonalBestMetricDefinition<AdditionalMetricId>[];
  getClearCounts?: (
    record: GameRecord,
  ) => Omit<PlayRecordClearPerformance, "elapsedMs">;
};

export function createPlayRecordDefinition<
  GameRecord extends ReadablePlayRecord,
  AdditionalMetricId extends string = never,
>({
  gameId,
  isRecord,
  getScore,
  getTimeDelta,
  additionalMetrics = [],
  getClearCounts,
}: PlayRecordDefinitionSource<
  GameRecord,
  AdditionalMetricId
>): PlayRecordDefinition<
  typeof PLAY_SCORE_METRIC_ID | "time-delta-ms" | AdditionalMetricId
> {
  return {
    gameId,
    isRecord,
    getComparisonKey: createPlayRecordValueReader(
      isRecord,
      ({ payload }) => payload.difficulty,
    ),
    getClearPerformance: createPlayRecordValueReader(isRecord, (record) => ({
      elapsedMs: record.payload.performance.elapsedMs,
      ...getClearCounts?.(record),
    })),
    personalBestMetrics: [
      { id: PLAY_SCORE_METRIC_ID, direction: "higher", getValue: getScore },
      { id: "time-delta-ms", direction: "lower", getValue: getTimeDelta },
      ...additionalMetrics,
    ],
  };
}

export type PlayRecordMetricId<Definition extends PlayRecordDefinition> =
  Definition["personalBestMetrics"][number]["id"];

export function getPlayRecordMetricValue(
  record: PlayRecord,
  definition: PlayRecordDefinition,
  metricId: string,
): number | null {
  const metric = definition.personalBestMetrics.find(
    (candidate) => candidate.id === metricId,
  );
  return metric?.getValue(record) ?? null;
}
