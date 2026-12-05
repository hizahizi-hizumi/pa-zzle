import { Equal, TrendingDown, TrendingUp } from "lucide-react";
import type { PerformanceTrend } from "@/lib/format-performance-difference";

/**
 * 基準との差と自己ベストとの差に共通の向きの印。値の大小ではなく良し悪しで選び、良い向きは上がる印、悪い向きは下がる印にする。
 * 少ないほど良い指標で値の向きの印を使うと、良い差が下向きになって悪い差と同じ形に見えるため。
 */
export const RESULT_TREND_ICONS = {
  better: TrendingUp,
  same: Equal,
  worse: TrendingDown,
} as const satisfies Record<PerformanceTrend, unknown>;
