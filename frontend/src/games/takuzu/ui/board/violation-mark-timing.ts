export const VIOLATION_MARK_DELAY_MS = 240;

/** Tailwind がクラス名を静的に抽出できるよう、待ち時間をクラス名に直接書く。色の途中は見せない。 */
export const violationMarkTimingClassName =
  "opacity-0 transition-opacity duration-0 group-data-violated:opacity-100 group-data-violated:delay-[240ms]";

export const violationDigitTimingClassName =
  "transition-colors duration-0 group-data-violated:delay-[240ms]";

/**
 * 待つ時間を呼び出し側が持つときの、違反の印の出し方。`data-violated` を置いたらすぐ出す。
 * 遊び方の例は、印と判定の言葉を同じ描画で替えるため、待つ時間を印ではなく判定の側で数える。
 */
export const violationMarkImmediateTimingClassName =
  "opacity-0 group-data-violated:opacity-100";
