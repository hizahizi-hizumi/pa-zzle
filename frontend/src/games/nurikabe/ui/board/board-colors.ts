/** 囲み終えた庭の面。塗るマスがまだ残る所のほうが明るく見えるよう、背景より沈める。線の色を混ぜると濁るので、背景の色相のまま暗くする。 */
export const closedGardenColor =
  "oklch(from var(--play-ground-color) calc(l - 0.08) min(c + 0.02, 0.115) h)";
