/**
 * 盤面で色が伝える意味の表。
 *
 * - `thread`: 引いた糸と、決まりに合った真珠の縁取り
 * - `cross`: 通らない印の ×
 * - `violation`: 決まりを破った真珠・枝分かれ・早く閉じた輪
 */
export const nightSkyColors = {
  sky: "#384a85",
  star: "#a6baf0",
  grid: "#5062a0",
  thread: "#a6baf0",
  cross: "#90a4db",
  violation: "#ff6b70",
  focus: "#ffffff",
  "white-pearl": "#ffffff",
  "white-pearl-shine": "#e6e9ec",
  "black-pearl": "#0a0e1f",
  "black-pearl-shine": "#a5a9b0",
} as const;

export type NightSkyColorName = keyof typeof nightSkyColors;

/** 目立たせない物の色を、`percent` だけ残して夜空へ寄せる。 */
export function recedeIntoSky(name: NightSkyColorName, percent: number) {
  return `color-mix(in srgb, ${nightSkyColors[name]} ${percent}%, ${nightSkyColors.sky})`;
}
