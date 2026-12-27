import type { CSSProperties } from "react";

/** 見ている行や列の空き地。地の色より明るくして、光の届いた所だと分かるようにする。 */
const LAMP = "#eefaf1";
/** 見ている行や列の、隠れたビルのマス。地の色より暗くして、陰だと分かるようにする。 */
const HIDDEN_LOT = "#93bda1";

export const cityColors = {
  /** 地・選んだマス・明るいマスのどれに落ちても、下の色が透けて見える影。 */
  shadow: "color-mix(in oklab, var(--play-line-color) 38%, transparent)",
  "hidden-shadow":
    "color-mix(in oklab, var(--play-line-color) 20%, transparent)",
  /** 隠れたビルの屋上。 */
  "hidden-roof":
    "color-mix(in oklab, var(--play-ground-color) 42%, var(--play-line-color))",
  lamp: LAMP,
  /** メモの字は小さいので、`play-memo` より濃くして、選んだマスや明るい行の上でも読めるようにする。 */
  memo: "color-mix(in oklab, var(--play-own-color) 66%, black)",
  "matched-ink": "var(--play-done)",
  "matched-sign-ink":
    "color-mix(in oklab, var(--play-touch) 72%, var(--play-own-color))",
  "hidden-lot": HIDDEN_LOT,
} as const;

export const cityColorStyle = Object.fromEntries(
  Object.entries(cityColors).map(([name, color]) => [`--city-${name}`, color]),
) as CSSProperties;
