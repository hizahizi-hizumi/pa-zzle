import type {
  PlayRecordDefinition,
  PlayRecordMetricId,
} from "@/features/records/play-record-definition";
import {
  formatCountDelta,
  formatElapsedTimeDelta,
} from "@/lib/format-performance-delta";
import {
  COUNT_DIFFERENCE_WORDS,
  formatDurationDifferenceAmount,
  formatPerformanceDifference,
  type PerformanceTrend,
  SCORE_DIFFERENCE_WORDS,
  TIME_DIFFERENCE_WORDS,
} from "@/lib/format-performance-difference";

type PlayRecordMetricAxisBounds = {
  minimum?: number;
  maximum?: number;
};

export type PlayRecordMetricAxisDisplay = PlayRecordMetricAxisBounds &
  ({ kind: "integer" } | { kind: "duration-ms" });

export type PlayRecordMetricDisplay = {
  id: string;
  label: string;
  formatValue: (value: number) => string;
  /**
   * 自己ベストとの差を、量と向きの言葉で書く（「5秒短い」「1回多い」）。
   * amount は差の大きさ（0以上）、trend はその指標で良いとする向きから見た差の向き。
   */
  formatDifference: (amount: number, trend: PerformanceTrend) => string;
  referenceValue?: number;
  axis?: PlayRecordMetricAxisDisplay;
};

type PlayRecordMetricPresentation = Omit<PlayRecordMetricDisplay, "id">;

export type PlayRecordDisplayDefinition = {
  definition: PlayRecordDefinition;
  getComparisonLabel: (comparisonKey: string) => string | null;
  metrics: readonly PlayRecordMetricDisplay[];
};

type PlayRecordDisplaySource<Definition extends PlayRecordDefinition> = Omit<
  PlayRecordDisplayDefinition,
  "definition" | "metrics"
> & {
  definition: Definition;
  metrics: Record<PlayRecordMetricId<Definition>, PlayRecordMetricPresentation>;
};

/**
 * 指標は記録定義の並び順で表示する。
 */
export function createPlayRecordDisplay<
  Definition extends PlayRecordDefinition,
>({
  metrics,
  ...display
}: PlayRecordDisplaySource<Definition>): PlayRecordDisplayDefinition {
  return {
    ...display,
    metrics: display.definition.personalBestMetrics.map(
      ({ id }: { id: PlayRecordMetricId<Definition> }) => ({
        id,
        ...metrics[id],
      }),
    ),
  };
}

export function getPlayRecordMetricDisplay(
  display: PlayRecordDisplayDefinition,
  metricId: string,
): PlayRecordMetricDisplay | undefined {
  return display.metrics.find((metric) => metric.id === metricId);
}

type PlayRecordCountUnit = "回" | "手" | "本" | "マス";

export const playScoreMetricPresentation: PlayRecordMetricPresentation = {
  label: "スコア",
  formatValue(value: number) {
    return `${value}点`;
  },
  formatDifference(amount: number, trend: PerformanceTrend) {
    return formatPerformanceDifference(
      `${amount}点`,
      trend,
      SCORE_DIFFERENCE_WORDS,
    );
  },
  referenceValue: 100,
  axis: { kind: "integer", minimum: 0, maximum: 100 },
};

export const timeDeltaMetricPresentation: PlayRecordMetricPresentation = {
  label: "基準時間との差",
  formatValue: formatElapsedTimeDelta,
  formatDifference(amount: number, trend: PerformanceTrend) {
    return formatPerformanceDifference(
      formatDurationDifferenceAmount(amount),
      trend,
      TIME_DIFFERENCE_WORDS,
    );
  },
  referenceValue: 0,
  axis: { kind: "duration-ms" },
};

/** 少ないほど良い回数。 */
export function createCountMetricPresentation(
  label: string,
  unit: PlayRecordCountUnit,
): PlayRecordMetricPresentation {
  return {
    label,
    formatValue(value: number) {
      return `${value}${unit}`;
    },
    formatDifference(amount: number, trend: PerformanceTrend) {
      return formatPerformanceDifference(
        `${amount}${unit}`,
        trend,
        COUNT_DIFFERENCE_WORDS,
      );
    },
    referenceValue: 0,
    axis: { kind: "integer", minimum: 0 },
  };
}

export const moveDeltaMetricPresentation: PlayRecordMetricPresentation = {
  label: "最短手数との差",
  formatValue: formatCountDelta,
  formatDifference(amount: number, trend: PerformanceTrend) {
    return formatPerformanceDifference(
      `${amount}手`,
      trend,
      COUNT_DIFFERENCE_WORDS,
    );
  },
  referenceValue: 0,
  axis: { kind: "integer", minimum: 0 },
};
