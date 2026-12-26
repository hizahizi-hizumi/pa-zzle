import { Fragment } from "react";

import { PlayMetric } from "@/components/PlayHeader/PlayHeaderSummary/PlayMetric";
import type { PlayHeaderMetric } from "@/components/play-header-metric";
import { formatElapsedTime } from "@/lib/format-elapsed-time";
import { cn } from "@/lib/utils";

type PlayHeaderMetricGroup = readonly PlayHeaderMetric[];

type PlayHeaderSummaryProps = {
  title: string;
  metrics: readonly PlayHeaderMetric[];
};

const metricsPerGroup = 2;

// 回数が1桁から2桁になっても周囲の計測値の位置を変えない。
const defaultCountReservedDigits = 2;

// Tailwind が静的に読み取れるようクラス名を列挙する。
const threeMetricsLayout =
  "flex-col @[14.5rem]:flex-row @[14.5rem]:justify-center @[14.5rem]:gap-4";
const fourMetricsLayout =
  "flex-col @[16.5rem]:flex-row @[16.5rem]:justify-center @[16.5rem]:gap-4";
const singleLineLayout = "justify-center";

function hasSomethingToShow(metric: PlayHeaderMetric): boolean {
  return metric.type !== "count" || metric.count > 0;
}

function groupMetrics(
  metrics: readonly PlayHeaderMetric[],
): PlayHeaderMetricGroup[] {
  const groups: PlayHeaderMetricGroup[] = [];
  for (let start = 0; start < metrics.length; start += metricsPerGroup) {
    groups.push(metrics.slice(start, start + metricsPerGroup));
  }
  return groups;
}

function getMetricLabel(metric: PlayHeaderMetric): string {
  switch (metric.type) {
    case "count":
      return metric.label;
    case "problem-fact":
      return metric.text;
    case "elapsed-time":
      return "時間";
  }
}

function selectLayout(metricGroups: readonly PlayHeaderMetricGroup[]): string {
  if (metricGroups.length <= 1) return singleLineLayout;
  const metricCount = metricGroups.reduce(
    (count, group) => count + group.length,
    0,
  );
  return metricCount <= 3 ? threeMetricsLayout : fourMetricsLayout;
}

export function PlayHeaderSummary({ title, metrics }: PlayHeaderSummaryProps) {
  const metricGroups = groupMetrics(metrics.filter(hasSomethingToShow));
  const layout = selectLayout(metricGroups);

  return (
    <div className="@container min-w-0 text-center">
      <h1 className="truncate text-play-context">{title}</h1>
      <div
        className={cn(
          "mt-1 flex items-center text-play-meta text-muted-foreground",
          layout,
        )}
      >
        {metricGroups.map((group) => (
          <div
            key={group.map(getMetricLabel).join("/")}
            className="flex items-center justify-center gap-4"
          >
            {group.map((metric) => (
              <Fragment key={getMetricLabel(metric)}>
                {metric.type === "count" ? (
                  <PlayMetric
                    label={metric.label}
                    value={String(metric.count)}
                    reservedDigits={
                      metric.reservedDigits ?? defaultCountReservedDigits
                    }
                  />
                ) : metric.type === "problem-fact" ? (
                  <span className="whitespace-nowrap">{metric.text}</span>
                ) : (
                  <PlayMetric
                    label={getMetricLabel(metric)}
                    value={formatElapsedTime(metric.elapsedMs)}
                  />
                )}
              </Fragment>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
