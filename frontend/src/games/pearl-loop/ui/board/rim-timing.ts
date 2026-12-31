/**
 * 真珠の縁取りの移り変わり。Tailwind がクラス名を静的に読めるよう、`STATE_MARK_DELAY_MS` をクラス名に直に書く。
 * 待つ間だけ transition を持たせ、待っている途中で盤面が仕上がったら、残りを待たずに出す。
 */
export const rimTimingClassName =
  "transition-none data-marked:delay-[240ms] data-marked:transition-opacity data-marked:duration-0";
