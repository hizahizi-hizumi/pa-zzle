/** 題材の色。盤と操作の部品の色は `play-*` に従う。 */
export const minesweeperToneClassNames = {
  opened: "fill-[#fbfbf7]",
  openedShine: "stroke-[#fbfbf7]",
  turf: "bg-[#b3c174] fill-[#b3c174]",
  turfRule:
    "stroke-[color-mix(in_oklab,#b3c174_30%,var(--play-line-color))] stroke-(length:--border-width-play-rule) fill-none [vector-effect:non-scaling-stroke]",
} as const;

/** チュートリアルの覆いで、開いたマスを塗る色。開いたマスの面と同じ色にする。 */
export const MINESWEEPER_OPENED_WASH_COLOR = "#fbfbf7";

/** チュートリアルの覆いで、伏せたマスを塗る色。抜いた伏せたマスが明るく浮いて見える濃さにする。 */
export const MINESWEEPER_TURF_WASH_COLOR =
  "color-mix(in oklab, #b3c174 50%, var(--play-line-color))";

/** 解き終えたときに、開いたマスを順に光らせる色。 */
export const MINESWEEPER_CLEAR_SHINE_COLOR = "#ffe98a";

/** 数字の値ごとの色。数字の大きさを、読む前に見分けられるようにする。 */
export const minesweeperNumberClassNames: readonly string[] = [
  "",
  "text-[#2458c5]",
  "text-[#1d7340]",
  "text-[#b42a22]",
  "text-[#6a3fb5]",
  "text-[#8f4a0c]",
  "text-[#0b7285]",
  "text-[#23291a]",
  "text-[#565b4d]",
];
