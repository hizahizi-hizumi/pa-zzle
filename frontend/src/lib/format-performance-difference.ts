import { formatDurationInWords } from "@/lib/format-elapsed-time";

/**
 * 比べた値に対して良い向きか。指標によって少ないほど良いものと多いほど良いものがあるので、
 * 差の印と言葉は値の大小ではなくこの向きで選ぶ。
 */
export type PerformanceTrend = "better" | "same" | "worse";

/** 差の向きを表す言葉の組。良い向き・悪い向きの順に、その指標で自然な言い方を置く。 */
export type PerformanceDifferenceWords = {
  better: string;
  worse: string;
};

export const TIME_DIFFERENCE_WORDS: PerformanceDifferenceWords = {
  better: "短い",
  worse: "長い",
};

export const COUNT_DIFFERENCE_WORDS: PerformanceDifferenceWords = {
  better: "少ない",
  worse: "多い",
};

export const SCORE_DIFFERENCE_WORDS: PerformanceDifferenceWords = {
  better: "高い",
  worse: "低い",
};

/** 少ないほど良い指標で、今の値から比べる値を引いた差の向き。 */
export function getLowerIsBetterTrend(difference: number): PerformanceTrend {
  return difference === 0 ? "same" : difference < 0 ? "better" : "worse";
}

/**
 * 差を、量と向きの言葉で書く（「8秒長い」「2手少ない」）。符号で書くと、少ないほど良い指標でマイナスが良い向きになり、
 * 向きを読み違えるため。差が無ければ量を書かずに「同じ」とする。
 */
export function formatPerformanceDifference(
  amount: string,
  trend: PerformanceTrend,
  words: PerformanceDifferenceWords,
): string {
  return trend === "same" ? "同じ" : `${amount}${words[trend]}`;
}

/** 時間の差の量を秒で書く。1秒に満たない差は「0秒」と書かず「1秒未満」として、差があることを残す。 */
export function formatDurationDifferenceAmount(amountMs: number): string {
  if (amountMs > 0 && amountMs < 1_000) return "1秒未満";
  return formatDurationInWords(Math.floor(amountMs / 1_000) * 1_000);
}
