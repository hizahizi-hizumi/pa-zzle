import type { ReactNode } from "react";
import {
  COMPARISON_LABELS,
  type ComparisonBasis,
} from "@/components/GameResultScreen/comparison-basis";

/**
 * 🎖 の数字が自己ベストと比べた値だと分かるよう、見える言葉の頭に付ける。自己ベストはどのゲームもレベルごとに比べ、
 * 同じ問題の記録とは限らないので、比べる範囲をレベルと書く。
 */
const PERSONAL_BEST_SCOPE = "このレベルの";
const PERSONAL_BEST_LABEL = "自己ベスト比";

/**
 * 自己ベスト比の言葉と値。時間や手数は、問題ごとに基準時間・最短手数が違うので、生の値でなく基準との差で自己ベストと比べる。
 * その指標では、何の差で比べたかを言葉の後ろに書き、生の値の差と食い違って見えないようにする。
 * 書き添えの「）」の後は空白を置かずに値を続ける。狭い列では、言葉と値の間、言葉の「このレベルの」の後、比べた差の書き添えの前、値の空白の順で折り返す。
 */
export function PersonalBestText({
  basis,
  children,
}: {
  basis?: ComparisonBasis;
  children: ReactNode;
}) {
  return (
    <>
      <span className="result-best-prefix">
        {PERSONAL_BEST_SCOPE}
        <wbr />
        {PERSONAL_BEST_LABEL}
        {basis && (
          <>
            <wbr />（{COMPARISON_LABELS[basis]}で）
          </>
        )}
      </span>
      {basis ? <wbr /> : " "}
      <span className="result-best-value">{children}</span>
    </>
  );
}
