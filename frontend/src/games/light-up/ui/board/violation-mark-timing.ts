/**
 * 違反の赤と、数字がちょうどになった薄さを出すまで待つ時間。印へ進む途中の電球で、隣の数字が一瞬だけ多すぎや
 * ちょうどになっても、見た目がちらつかないよう、出すときだけ待つ。
 * 240ms は、同じマスを続けて押す間隔（120〜200ms）より長く、手を止めればすぐ見える長さ。消すときは待たない。
 */
export const VIOLATION_MARK_DELAY_MS = 240;

/**
 * 違反の赤の出し方。赤を持つ要素の祖先（`group`）に `data-violated` を置くと、`VIOLATION_MARK_DELAY_MS` 待ってから一度に出る。
 * 状態の切り替わりなので、色の途中を見せない。Tailwind がクラス名を静的に読めるよう、待つ時間をクラス名に直に書く。
 */
export const violationMarkTimingClassName =
  "opacity-0 transition-opacity duration-0 group-data-violated:opacity-100 group-data-violated:delay-[240ms]";

/**
 * 数字の色の出し方。数字の祖先（`group`）に `data-violated` を置くと赤に、`data-exact` を置くと薄くなる。
 * どちらも `VIOLATION_MARK_DELAY_MS` 待ってから一度に替わり、戻すときは待たない。状態の切り替わりなので、色の途中を見せない。
 */
export const clueStateTimingClassName =
  "transition-[color,opacity] duration-0 group-data-violated:text-(--blueprint-violated-clue) group-data-violated:delay-[240ms] group-data-exact:opacity-45 group-data-exact:delay-[240ms]";
