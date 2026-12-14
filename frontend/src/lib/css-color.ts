/** CSS の色の sRGB の成分と不透明度。どれも 0〜255。 */
export type CssColorRgba = readonly [
  red: number,
  green: number,
  blue: number,
  alpha: number,
];

/** `oklch()` など複数の CSS の色表記を sRGB の成分に揃えるため、キャンバスを使う。 */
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
