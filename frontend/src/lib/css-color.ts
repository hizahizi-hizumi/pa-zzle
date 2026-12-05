/** CSS の色の sRGB の成分と不透明度。どれも 0〜255。 */
export type CssColorRgba = readonly [
  red: number,
  green: number,
  blue: number,
  alpha: number,
];

/**
 * CSS の色を、キャンバスに塗って sRGB の成分と不透明度で読む。`oklch()` などの書き方の色も同じ形にそろう。
 * キャンバスの無い環境では `null`。
 */
export function readCssColorRgba(color: string): CssColorRgba | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return null;
  }
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const { data } = context.getImageData(0, 0, 1, 1);
  return [data[0] ?? 0, data[1] ?? 0, data[2] ?? 0, data[3] ?? 0];
}
