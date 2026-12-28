import type { CSSProperties } from "react";

export const windowColors = {
  // 点いた窓の白といちばん離れた明るさにして、残った明かりの形を読めるようにする。
  dark: "color-mix(in oklab, var(--play-line-color) 80%, black)",
  // 遊ぶ人が付けた印の色（`play-own`）は、暗い窓の上で見えない。点いた窓と暗い窓のどちらの上でも同じ印に見えるよう、間の明るさにする。
  mark: "color-mix(in oklab, var(--play-ground-color) 54%, var(--play-line-color))",
  /** 完成したときに暗い窓を横切る帯の色。 */
  moonlight:
    "color-mix(in oklab, var(--play-ground-color) 60%, var(--play-touch))",
} as const;

export const windowColorStyle = {
  "--window-dark": windowColors.dark,
  "--window-mark": windowColors.mark,
} as CSSProperties;
