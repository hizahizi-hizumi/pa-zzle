/** 押し間違えたテントをすぐに押して外すときの知らせを見せないよう、続けて押す間隔（120〜200ms）より長く待つ。 */
export const STATE_MARK_DELAY_MS = 240;

// Tailwind がクラス名を静的に読めるよう、`STATE_MARK_DELAY_MS` をクラス名に直に書く。
// 状態の切り替わりなので、色の途中を見せない。まだ操作の無い盤面（`data-marks-settled`）では、済んだ姿として待たずに出す。
export const violationMarkTimingClassName =
  // 張った瞬間に作られるテントでも待つよう、作られた時点の姿を `starting` で決める。
  "opacity-0 transition-opacity duration-0 group-data-violated:opacity-100 group-data-violated:delay-[240ms] starting:group-data-violated:opacity-0 in-data-marks-settled:delay-0!";

export const lineStateTimingClassName =
  "transition-colors duration-0 data-violated:text-play-touch data-violated:delay-[240ms] data-exact:text-play-done data-exact:delay-[240ms] in-data-marks-settled:delay-0!";

/** 完成したら、盤面の姿と同時に切り替える。待っている途中の薄さも打ち切るよう、切り替わりごと無くす。 */
export const completedLineStateClassName = "text-play-done transition-none";
