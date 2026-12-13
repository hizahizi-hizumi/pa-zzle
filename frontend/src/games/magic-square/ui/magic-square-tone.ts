/**
 * 数を刻んだ石の盤と、盤のくぼみに収める石の札の色で、共通UIの意味色（`primary`・`ring`・`destructive` など）は流用しない。
 * 明るさは、くぼみがいちばん暗く、盤の面、地、札の順に明るい。最初から置いてある数は盤の面に刻んだ濃い墨、
 * 置いた数は札に書いた藍の墨、メモはくぼみに書いた石墨の色で、札の有無と字の大きさでも見分けられるようにする。
 */
export const magicSquareTone = {
  ground: "#dcd7ce",
  groundGrain: "#8a8070",
  slab: "#c9c2b5",
  recess: "#b2a999",
  tablet: "#f4f0e8",
  givenInk: "#2b2722",
  placedInk: "#2c4d73",
  memoInk: "#3d3831",
  usedInk: "#8c8474",
  sumInk: "#5a544b",
  magicSumLabel: "#6f685e",
  selection: "#c26a12",
  selectedLine: "rgba(194,106,18,0.16)",
  matched: "#2f7a4b",
  violated: "#b3341f",
  /** クリアの演出で、列をなぞってマスに走らせる光。札にも盤の面にも見える、暖かい色にする。 */
  clearGlint: "rgba(236,186,92,0.6)",
} as const;
