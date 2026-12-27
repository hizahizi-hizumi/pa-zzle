// 残りの空白を見渡して読むパズルなので、斜めの境目で出る明るさの差よりずっと濃くする。
const water =
  "color-mix(in oklab, var(--play-ground-color) 60%, var(--play-own-color))";

/** `ship` は、船。`water` は、海と決めたマス。`given-water` は、最初から見えている海のマス。`given-ship` は、最初から見えている船のマスの面。`mark` は、海の上の点と、クリアで船のまわりに広がる輪。 */
export const seaColors = {
  // 濃い海の上では、遊ぶ人が置いた物の色のままだと船が沈む。
  ship: "var(--play-own-on-selected)",
  water,
  "given-water": `color-mix(in oklab, ${water} 62%, var(--play-line-color))`,
  "given-ship": "color-mix(in oklab, var(--play-ground-color) 42%, white)",
  mark: "color-mix(in oklab, var(--play-ground-color) 45%, white)",
} as const;

export const seaColorStyle = Object.fromEntries(
  Object.entries(seaColors).map(([name, color]) => [`--sea-${name}`, color]),
);
