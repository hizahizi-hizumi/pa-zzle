import { Award } from "lucide-react";
import {
  COMPARISON_LABELS,
  COMPARISON_REFERENCES,
} from "@/components/GameResultScreen/comparison-basis";
import { PersonalBestText } from "@/components/GameResultScreen/PersonalBestText";
import { describeResultRecordComparison } from "@/components/GameResultScreen/result-record-comparison";
import { RESULT_TREND_ICONS } from "@/components/GameResultScreen/result-trend-icons";
import type { GameResultMetric } from "@/components/game-result-contract";
import type {
  ResultRecordComparison,
  ResultRecordImprovement,
} from "@/games/play";

type ResultMetricProps = GameResultMetric & {
  improvement?: ResultRecordImprovement;
  bestComparison?: ResultRecordComparison;
};

type ResultMetricComparison = NonNullable<GameResultMetric["comparison"]>;

function describeComparison({
  basis,
  trend,
  display,
}: ResultMetricComparison): string {
  return `${COMPARISON_REFERENCES[basis]}${trend === "same" ? "と" : "より"}${display}`;
}

export function ResultMetric({
  label,
  value,
  comparison,
  improvement,
  bestComparison,
}: ResultMetricProps) {
  const Direction = comparison ? RESULT_TREND_ICONS[comparison.trend] : null;
  const GapIcon = bestComparison
    ? RESULT_TREND_ICONS[bestComparison.trend]
    : null;
  return (
    <div className="result-quiet-metric">
      <dt className="result-metric-label">{label}</dt>
      <dd>{value}</dd>
      {comparison && Direction && (
        <dd
          className="result-metric-comparison"
          data-trend={comparison.trend}
          title={describeComparison(comparison)}
          aria-label={describeComparison(comparison)}
        >
          <Direction aria-hidden="true" />
          <span aria-hidden="true">
            <span className="result-comparison-label">
              {COMPARISON_LABELS[comparison.basis]}
            </span>{" "}
            <span className="result-comparison-value">
              {comparison.display}
            </span>
          </span>
        </dd>
      )}
      {improvement && (
        <dd
          className="result-metric-best"
          title={`${improvement.label}：${improvement.previous}から${improvement.current}へ`}
          aria-label={`${improvement.label}の自己ベスト更新：${improvement.previous}から${improvement.current}、${improvement.improvement}`}
        >
          <Award aria-hidden="true" />
          <strong aria-hidden="true">
            <PersonalBestText basis={comparison?.basis}>
              {improvement.improvement}
            </PersonalBestText>
          </strong>
        </dd>
      )}
      {!improvement && bestComparison && GapIcon && (
        <dd
          className="result-metric-best-gap"
          data-trend={bestComparison.trend}
          title={describeResultRecordComparison(bestComparison)}
          aria-label={describeResultRecordComparison(bestComparison)}
        >
          <GapIcon aria-hidden="true" />
          <span aria-hidden="true">
            <PersonalBestText basis={comparison?.basis}>
              {bestComparison.delta}
            </PersonalBestText>
          </span>
        </dd>
      )}
    </div>
  );
}
