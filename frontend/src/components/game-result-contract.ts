import type { PerformanceTrend } from "@/lib/format-performance-difference";

/** プレイ結果の画面へ渡す表示済みの指標。 */
export type GameResultMetric = {
  label: string;
  recordMetricId?: string;
  value: string;
  /** 基準時間・最短手数との差。どちらも少ないほど良い。 */
  comparison?: {
    basis: "referenceTime" | "minimumMoves";
    trend: PerformanceTrend;
    /** 差を量と向きの言葉で書いたもの（「1分37秒短い」「2手多い」「同じ」）。 */
    display: string;
  };
};

export type GameResultDetailMetric = {
  label: string;
  value: string;
};

export type GameResultScoreCriterion = {
  label: string;
  description: string;
};

export type GameResultScoreCriteria = readonly GameResultScoreCriterion[];
