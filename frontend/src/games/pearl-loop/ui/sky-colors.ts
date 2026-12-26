/**
 * 盤面で色が伝える意味の表。
 *
 * - `thread`: 引いた糸と、決まりに合った真珠の縁取り
 * - `cross`: 通らない印の ×
 * - `violation`: 決まりを破った真珠・枝分かれ・早く閉じた輪
 */
export const skyColors = {
  sky: "#b3bdea",
  star: "#8d9ad6",
  grid: "#7f8dcf",
  thread: "#2848bf",
  cross: "#4a60bd",
  violation: "#c02433",
  focus: "#1d2766",
  "white-pearl": "#ffffff",
  "white-pearl-shine": "#dfe4f4",
  "black-pearl": "#1a2150",
  "black-pearl-shine": "#a5a9b0",
} as const;

export type SkyColorName = keyof typeof skyColors;

/** 目立たせない物の色を、`percent` だけ残して空へ寄せる。 */
export function recedeIntoSky(name: SkyColorName, percent: number) {
  return `color-mix(in srgb, ${skyColors[name]} ${percent}%, ${skyColors.sky})`;
}
