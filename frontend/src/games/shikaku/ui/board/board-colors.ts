/** なぞっている間の、まだ引いていない四角の面。重なって消える四角と見分けられるよう、引いた四角の色を混ぜない。 */
export const draftFaceColor =
  "color-mix(in oklab, var(--play-touch) 80%, var(--play-ground-color))";

/** 完成して光った瞬間の四角の面。白い数字が読める濃さを残す。 */
export const flashedFaceColor =
  "color-mix(in oklab, var(--play-own-color) 70%, var(--play-touch))";

/** 決まりに反した四角の数字。間違いの色のままだと、背景の濃い側で字が沈む。 */
export const violatingClueColor =
  "color-mix(in oklab, var(--play-wrong) 85%, black)";
