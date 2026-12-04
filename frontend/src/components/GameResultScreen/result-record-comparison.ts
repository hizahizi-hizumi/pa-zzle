import type { ResultRecordComparison } from "@/games/play";

/** 🎖 の数字が自己ベストと比べた値だと分かるよう、見える言葉の頭に付ける。 */
export const PERSONAL_BEST_PREFIX = "自己ベスト比 ";

export function describeResultRecordComparison(
  comparison: ResultRecordComparison,
): string {
  return `${comparison.label}の自己ベストとの差：${comparison.previous}から${comparison.current}、${comparison.delta}`;
}
