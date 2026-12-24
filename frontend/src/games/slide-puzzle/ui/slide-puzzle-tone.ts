/** チュートリアルの覆いの元の色。覆ったタイルを下地の色に沈めず、空白と見分けられるようにする。 */
export const SLIDE_PUZZLE_TILE_COLOR = "#fffdf8";

export const slidePuzzleToneClassNames = {
  ground: "bg-[#e9dfd0]",
  trayFrame: "before:bg-[#fffdf8]",
  trayFloor: "after:bg-[#b3a48f]",
  tile: "bg-[#fffdf8] text-[#3d4650]",
  ringStroke: "stroke-[#3c74bd]",
  closedRingFill: "fill-[#d6e4f5]",
} as const;
