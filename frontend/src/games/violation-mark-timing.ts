/** 同じ所を続けて押す間隔（120〜200ms）より長く、手を止めればすぐ見える長さ。 */
export const STATE_MARK_DELAY_MS = 240;

// Tailwind がクラス名を静的に読めるよう、`STATE_MARK_DELAY_MS` をクラス名に直に書く。

/**
 * 決まりに反した印の出方。出るときも消えるときも、途中の色を見せずに替える。
 * `self` は `data-violated` を付けた要素に、`group` は `group` と `data-violated` を付けた要素の中に、替える値の `transition-*` と一緒に付ける。
 */
export const violationMarkDelayClassNames = {
  self: "duration-0 data-violated:delay-[240ms]",
  group: "duration-0 group-data-violated:delay-[240ms]",
} as const;

/** 続けて押して値を回す盤面で、ちょうどになった数字の見え方を替えるまで待つ。`data-exact` を付けた要素と、その中の要素に付ける。 */
export const exactMarkDelayClassNames = {
  self: "data-exact:delay-[240ms]",
  group: "group-data-exact:delay-[240ms]",
} as const;
