/** 押し間違えた糸をすぐに押して消すときの知らせを見せないよう、続けて押す間隔（120〜200ms）より長く待つ。 */
export const STATE_MARK_DELAY_MS = 240;

// Tailwind がクラス名を静的に読めるよう、`STATE_MARK_DELAY_MS` をクラス名に直に書く。
// 状態の切り替わりなので色の途中は見せず、元へ戻るときは待たない。
// 待つ間だけ transition を持たせ、待っている途中で盤面が仕上がったら、残りを待たずに出す。
export const stateMarkTimingClassName =
  "transition-none data-marked:transition-opacity data-marked:duration-0 data-marked:delay-[240ms]";

/** 縁取りは、出るときだけ、真珠の下から広げる。 */
export const rimTimingClassName =
  "transition-none ease-standard data-marked:transition-[opacity,scale] data-marked:duration-[0ms,var(--duration-normal)] data-marked:delay-[240ms]";
