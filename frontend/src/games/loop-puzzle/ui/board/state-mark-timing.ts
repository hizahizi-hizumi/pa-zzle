/** 押し間違えた線をすぐに押して消すときの知らせを見せないよう、続けて押す間隔（120〜200ms）より長く待つ。 */
export const STATE_MARK_DELAY_MS = 240;

// Tailwind がクラス名を静的に読めるよう、`STATE_MARK_DELAY_MS` をクラス名に直に書く。
// 状態の切り替わりなので色の途中は見せず、元へ戻るときは待たない。
export const stateMarkTimingClassName =
  "transition-[fill,opacity,font-weight] duration-0 data-marked:delay-[240ms]";
