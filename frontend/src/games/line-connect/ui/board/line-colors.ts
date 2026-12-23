/** 線と丸の色を塗る布の色。線の色は、どれもこの色に対して 3:1 以上の輝度比を持つ。 */
export const LINE_CONNECT_CLOTH_COLOR = "#f6f1e6";

/**
 * 線の番号の順の色。色の見え方の違い（1型・2型・3型）も含めて、近い2色の差が大きい組から並べ、
 * 線の少ない盤面ほど見分けやすくする。
 */
const lineColors = [
  "#be5594",
  "#2d9c11",
  "#592d22",
  "#200c6e",
  "#224e59",
  "#2c77e8",
  "#6e5b0c",
  "#2c2ce8",
  "#78716c",
] as const;

export function getLineConnectLineColor(line: number): string {
  return lineColors[line % lineColors.length]!;
}

export const _private = { lineColors };
