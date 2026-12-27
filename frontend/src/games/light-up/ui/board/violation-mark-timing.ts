/** 同じマスを続けて押す間隔（120〜200ms）より長く、手を止めればすぐ見える長さ。 */
export const VIOLATION_MARK_DELAY_MS = 240;

// Tailwind がクラス名を静的に読めるよう、`VIOLATION_MARK_DELAY_MS` をクラス名に直に書く。
// 状態の切り替わりなので、色の途中を見せない。
export const cameraStateTimingClassName =
  // 置いた瞬間に作られるカメラでも待つよう、作られた時点の姿を `starting` で決める。
  "transition-[fill] duration-0 group-data-violated:fill-play-touch group-data-violated:delay-[240ms] starting:group-data-violated:fill-play-own";

export const cameraLensStateTimingClassName =
  "transition-[fill] duration-0 group-data-violated:fill-play-wrong group-data-violated:delay-[240ms] starting:group-data-violated:fill-(--blueprint-covered-floor)";

export const violatedFaceTimingClassName =
  "opacity-0 transition-opacity duration-0 group-data-violated:opacity-100 group-data-violated:delay-[240ms] starting:group-data-violated:opacity-0";

export const clueStateTimingClassName =
  "transition-[color] duration-0 group-data-violated:text-play-touch group-data-violated:delay-[240ms] group-data-exact:text-(--blueprint-exact-clue) group-data-exact:delay-[240ms]";
