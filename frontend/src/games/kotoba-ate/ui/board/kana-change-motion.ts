import type { CSSProperties } from "react";

/** 確かさが変わった文字の、色が変わる・消える・現れる時間。 */
export const KANA_CHANGE_MS = 280;

/** 消えた文字の跡に、空いた場所の印か、隠れていた文字が現れ始めるまでの時間。 */
const VACATED_APPEAR_DELAY_MS = 260;

/** 描き始めの遅れで、現れる動きの終わりを切らないための余り。 */
const APPEAR_MARGIN_MS = 40;

/** 外れた文字の返事が出てから、消えた跡に印か文字が現れ終わるまでの時間。 */
export const VACATED_SETTLE_MS =
  VACATED_APPEAR_DELAY_MS + KANA_CHANGE_MS + APPEAR_MARGIN_MS;

/** 分かった文字を打って通り過ぎたときに、その文字の色を変えて戻すまでの時間。 */
export const PASSED_KANA_MS = 420;

export const kanaChangeStyle = {
  "--kana-change": `${KANA_CHANGE_MS}ms`,
  "--vacated-appear-delay": `${VACATED_APPEAR_DELAY_MS}ms`,
} as CSSProperties;

export const kanaFadeClassName =
  "transition-opacity duration-(--kana-change) ease-standard motion-reduce:transition-none";

export const kanaAppearClassName =
  "animate-in fade-in fill-mode-backwards duration-(--kana-change) ease-standard motion-reduce:animate-none";
