import type {
  PlayRecordDefinition,
  PlayRecordMetricId,
} from "@/features/records/play-record-definition";
import {
  formatDurationInWords,
  formatElapsedTime,
} from "@/lib/format-elapsed-time";
import {
  floorTimeDeltaToSecond,
  formatCountDelta,
  formatElapsedTimeDelta,
} from "@/lib/format-performance-delta";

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
  /** `formatValue` が端数を落とすときの、落とした後の値。差を、画面に出す値どうしの差に合わせるために使う。 */
  toShownValue?: (value: number) => number;
  formatImprovement: (amount: number) => string;
  formatGap: (amount: number) => string;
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

type PlayRecordCountUnit = "回" | "手" | "個" | "本" | "台" | "マス";

export const playScoreMetricPresentation: PlayRecordMetricPresentation = {
  label: "スコア",
  formatValue(value: number) {
    return `${value}点`;
  },
  formatImprovement(amount: number) {
    return `+${amount}点`;
  },
  formatGap(amount: number) {
    return `${amount}点`;
  },
  referenceValue: 100,
  axis: { kind: "integer", minimum: 0, maximum: 100 },
};

export const timeDeltaMetricPresentation: PlayRecordMetricPresentation = {
  label: "基準時間との差",
  formatValue: formatElapsedTimeDelta,
  toShownValue: floorTimeDeltaToSecond,
  formatImprovement(amount: number) {
    return `${formatDurationInWords(amount)}短縮`;
  },
  formatGap: formatElapsedTime,
  referenceValue: 0,
  axis: { kind: "duration-ms" },
};

export function createCountMetricPresentation(
  label: string,
  unit: PlayRecordCountUnit,
): PlayRecordMetricPresentation {
  return {
    label,
    formatValue(value: number) {
      return `${value}${unit}`;
    },
    formatImprovement(amount: number) {
      return `${amount}${unit}減`;
    },
    formatGap(amount: number) {
      return `${amount}${unit}`;
    },
    referenceValue: 0,
    axis: { kind: "integer", minimum: 0 },
  };
}

export const moveDeltaMetricPresentation: PlayRecordMetricPresentation = {
  label: "最短手数との差",
  formatValue(value: number) {
    return `${formatCountDelta(value)}手`;
  },
  formatImprovement(amount: number) {
    return `${amount}手減`;
  },
  formatGap(amount: number) {
    return `${amount}手`;
  },
  referenceValue: 0,
  axis: { kind: "integer", minimum: 0 },
};
