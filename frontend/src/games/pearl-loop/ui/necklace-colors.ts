import type { CSSProperties } from "react";

/**
 * 盤面で色が伝える意味の表。
 *
 * - `thread`: 引いた糸と、なぞって消している糸の跡
 * - `cross`: 通らない印の ×
 * - `satisfied`: 決まりに合った真珠
 * - `violation`: 決まりを破った真珠・枝分かれ・早く閉じた輪
 */
export const necklaceColors = {
  ground: "#b9c6b4",
  cloth: "#dbe4d6",
  weave: "#d5dfd0",
  seam: "#b9c7b3",
  thread: "#23465c",
  "thread-shine": "#6f94a8",
  cross: "#66755f",
  "white-pearl-shine": "#ffffff",
  "white-pearl": "#fbf6f0",
  "white-pearl-shade": "#b9aeb0",
  "white-pearl-rim": "#79706b",
  "black-pearl-shine": "#eef4f4",
  "black-pearl": "#4d5a62",
  "black-pearl-shade": "#12171b",
  "black-pearl-rim": "#0b0e11",
  satisfied: "#8f5f06",
  violation: "#c31224",
} as const;

export type NecklaceColorName = keyof typeof necklaceColors;

export const necklaceColorStyle = Object.fromEntries(
  Object.entries(necklaceColors).map(([name, color]) => [
    `--necklace-${name}`,
    color,
  ]),
) as CSSProperties;
