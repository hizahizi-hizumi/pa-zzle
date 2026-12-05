import { Award, Equal, TrendingDown } from "lucide-react";
import type { ReactNode } from "react";
import type { ResultRecordComparison } from "@/games/play";

/**
 * 🎖 の数字が自己ベストと比べた値だと分かるよう、見える言葉の頭に付ける。自己ベストはどのゲームもレベルごとに比べ、
 * 同じ問題の記録とは限らないので、比べる範囲をレベルと書く。
 */
const PERSONAL_BEST_SCOPE = "このレベルの";
const PERSONAL_BEST_LABEL = "自己ベスト比";

/**
 * 自己ベスト比の言葉と値。狭い列では、言葉と値の間、言葉の「このレベルの」の後、値の空白の順で折り返す。
 */
export function PersonalBestText({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="result-best-prefix">
        {PERSONAL_BEST_SCOPE}
        <wbr />
        {PERSONAL_BEST_LABEL}
      </span>{" "}
      <span className="result-best-value">{children}</span>
    </>
  );
}

/** 自己ベストとの差の印。良い向きだけ達成の印にし、悪い向きは下がる印にして、良し悪しを形でも分ける。 */
export const PERSONAL_BEST_GAP_ICONS = {
  better: Award,
  same: Equal,
  worse: TrendingDown,
} as const satisfies Record<ResultRecordComparison["trend"], unknown>;
