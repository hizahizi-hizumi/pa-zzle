import type { GameResultMetric } from "@/components/game-result-contract";

export type ComparisonBasis = NonNullable<
  GameResultMetric["comparison"]
>["basis"];

/** 見える言葉。基準との差も自己ベストとの差も「〜比 量と向きの言葉」で書く。 */
export const COMPARISON_LABELS = {
  referenceTime: "基準比",
  minimumMoves: "最短比",
} as const satisfies Record<ComparisonBasis, string>;

export const COMPARISON_REFERENCES = {
  referenceTime: "基準時間",
  minimumMoves: "最短手数",
} as const satisfies Record<ComparisonBasis, string>;
