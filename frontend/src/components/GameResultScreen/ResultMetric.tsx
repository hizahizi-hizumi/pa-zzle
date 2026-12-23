import { ArrowDownRight, ArrowUpRight, Award, Equal } from "lucide-react";
import { describeResultRecordComparison } from "@/components/GameResultScreen/result-record-comparison";
import type { GameResultMetric } from "@/components/game-result-contract";
import type {
  ResultRecordComparison,
  ResultRecordImprovement,
} from "@/games/play";

type ResultMetricProps = GameResultMetric & {
  improvement?: ResultRecordImprovement;
  bestComparison?: ResultRecordComparison;
};

type ComparisonBasis = NonNullable<GameResultMetric["comparison"]>["basis"];

const comparisonTerms = {
  referenceTime: {
    label: "基準差",
    reference: "基準時間",
    less: "より短い",
    more: "より長い",
  },
  minimumMoves: {
    label: "最短差",
    reference: "最短手数",
    less: "より少ない",
    more: "より多い",
  },
  targetCount: {
    label: "目安差",
    reference: "目安の回数",
    less: "より少ない",
    more: "より多い",
  },
} as const satisfies Record<
  ComparisonBasis,
  { label: string; reference: string; less: string; more: string }
>;

function describeComparison({
  basis,
  difference,
  display,
}: NonNullable<GameResultMetric["comparison"]>): string {
  const { reference, less, more } = comparisonTerms[basis];
  const meaning = difference === 0 ? "と同じ" : difference < 0 ? less : more;
  return `${reference}${meaning} ${display}`;
}

export function ResultMetric({
  label,
  value,
  comparison,
  improvement,
  bestComparison,
}: ResultMetricProps) {
  const Direction = comparison
    ? comparison.difference < 0
      ? ArrowDownRight
      : comparison.difference > 0
        ? ArrowUpRight
        : Equal
    : null;
  return (
    <div className="result-quiet-metric">
      <dt className="result-metric-label">{label}</dt>
      <dd>{value}</dd>
      {comparison && Direction && (
        <dd
          className="result-metric-comparison"
          title={describeComparison(comparison)}
          aria-label={describeComparison(comparison)}
        >
          <Direction aria-hidden="true" />
          <span aria-hidden="true">
            {comparisonTerms[comparison.basis].label} {comparison.display}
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
            {comparison && `${comparisonTerms[comparison.basis].label} `}
            {improvement.improvement}
          </strong>
        </dd>
      )}
      {!improvement && bestComparison && (
        <dd
          className="result-metric-best-gap"
          title={describeResultRecordComparison(bestComparison)}
          aria-label={describeResultRecordComparison(bestComparison)}
        >
          <Award aria-hidden="true" />
          <span aria-hidden="true">{bestComparison.delta}</span>
        </dd>
      )}
    </div>
  );
}
