/** `color` を、`other` に `ratio`（%）だけ残して混ぜた色。 */
export function mixLineConnectColor(
  color: string,
  ratio: number,
  other: string,
): string {
  // 暗い色の糸でも、明るい糸との差が同じように見える色空間で混ぜる。
  return `color-mix(in oklab, ${color} ${ratio}%, ${other})`;
}

/** 糸とボタンを載せる布の色。糸の色は、どれもこの色に対して 3:1 以上の輝度比を持つ。 */
export const LINE_CONNECT_CLOTH_COLOR = "#fbecea";

/** しつけ糸の色。布に溶けないよう、布に対して 3:1 以上の輝度比を持つ色で縁取る。 */
export const LINE_CONNECT_BASTING_COLOR = "#ffffff";
export const LINE_CONNECT_BASTING_EDGE_COLOR = "#8f665f";

/**
 * 線の番号の順の糸の色。色の見え方の違い（1型・2型・3型）も含めて差の大きい組を選び、
 * 刺繍糸の色見本にあるような、落ち着いた色に収める。続く番号で明るさか色みがはっきり変わるように並べる。
 */
const lineColors = [
  "#6a8b5a",
  "#003a64",
  "#c06fa1",
  "#7a5214",
  "#793ca6",
  "#136b6b",
  "#e75a14",
  "#5188e1",
  "#660621",
] as const;

export function getLineConnectLineColor(line: number): string {
  return lineColors[line % lineColors.length]!;
}

export const _private = { lineColors };
