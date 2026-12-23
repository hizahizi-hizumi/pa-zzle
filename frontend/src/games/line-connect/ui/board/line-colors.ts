/** 糸とボタンを載せる布の色。糸の色は、どれもこの色に対して 3:1 以上の輝度比を持つ。 */
export const LINE_CONNECT_CLOTH_COLOR = "#f4efe3";

/**
 * 線の番号の順の糸の色。色の見え方の違い（1型・2型・3型）も含めて差の大きい組を選び、
 * 続く番号で明るさか色みがはっきり変わるように並べる。
 */
const lineColors = [
  "#6f8f55",
  "#1e4976",
  "#bc6baa",
  "#4d4b00",
  "#8426df",
  "#007976",
  "#f04a15",
  "#5686f2",
  "#77394e",
] as const;

export function getLineConnectLineColor(line: number): string {
  return lineColors[line % lineColors.length]!;
}

export const _private = { lineColors };
