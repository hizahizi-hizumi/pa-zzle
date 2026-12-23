import type { CSSProperties } from "react";

/** 確かさが変わった文字の、色が変わる・消える・現れる時間。 */
export const KANA_CHANGE_MS = 280;

/** 消えた文字の跡に、空いた場所の印が現れ始めるまでの時間。 */
const HOLLOW_APPEAR_DELAY_MS = 260;

export const kanaChangeStyle = {
  "--kana-change": `${KANA_CHANGE_MS}ms`,
  "--hollow-appear-delay": `${HOLLOW_APPEAR_DELAY_MS}ms`,
} as CSSProperties;

export const kanaFadeClassName =
  "transition-opacity duration-(--kana-change) ease-standard motion-reduce:transition-none";

export const kanaAppearClassName =
  "animate-in fade-in fill-mode-backwards duration-(--kana-change) ease-standard motion-reduce:animate-none";
