import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

type PlayPaletteTone = "light" | "medium" | "deep";

type PlayPaletteColors = Omit<PlayGroundDesign, "partColors"> & {
  /** ピクトグラムの紺の板に載せる差し色。プレイ画面では使わない。 */
  pictogramColor: string;
};

type PlayPaletteHue = Omit<PlayPaletteColors, "groundColor"> & {
  groundColors: Record<PlayPaletteTone, string>;
};

function createHue({
  groundColors,
  ...colors
}: PlayPaletteHue): Record<PlayPaletteTone, PlayPaletteColors> {
  return {
    light: { ...colors, groundColor: groundColors.light },
    medium: { ...colors, groundColor: groundColors.medium },
    deep: { ...colors, groundColor: groundColors.deep },
  };
}

/**
 * ゲームの色を選ぶ表。選び方は `PUZZLE-DESIGN.md` の「色の決め方」に従う。
 * 同じ段の背景は、どの色相でも明るさと鮮やかさをそろえてある。
 */
export const playPalette = {
  /** 木の色と橙 */
  wood: createHue({
    lineColor: "#633e16",
    ownColor: "#7e4503",
    pictogramColor: "#f28f36",
    // medium だけは、将棋盤の木の色に合わせる。
    groundColors: { light: "#efd4bb", medium: "#deba80", deep: "#d8aa7e" },
  }),
  /** 黄土と黄 */
  ochre: createHue({
    lineColor: "#54470d",
    ownColor: "#655401",
    pictogramColor: "#e8bb2b",
    groundColors: { light: "#e2d9b8", medium: "#d4c898", deep: "#c4b479" },
  }),
  /** 草の緑 */
  grass: createHue({
    lineColor: "#3e4f1e",
    ownColor: "#475f02",
    pictogramColor: "#98c32e",
    groundColors: { light: "#d2dfbf", medium: "#bdcfa1", deep: "#a8be85" },
  }),
  green: createHue({
    lineColor: "#205335",
    ownColor: "#036639",
    pictogramColor: "#2bbb71",
    groundColors: { light: "#c3e2cc", medium: "#a6d4b5", deep: "#8bc49e" },
  }),
  teal: createHue({
    lineColor: "#04534c",
    ownColor: "#05635b",
    pictogramColor: "#01baac",
    groundColors: { light: "#b9e3dd", medium: "#97d6cd", deep: "#76c5bb" },
  }),
  /** 水と氷の青 */
  water: createHue({
    lineColor: "#05515f",
    ownColor: "#056070",
    pictogramColor: "#02b8d6",
    groundColors: { light: "#b8e1ec", medium: "#96d3e2", deep: "#75c2d4" },
  }),
  blue: createHue({
    lineColor: "#204b6d",
    ownColor: "#03598f",
    pictogramColor: "#279ced",
    groundColors: { light: "#c1ddf6", medium: "#a5cdef", deep: "#89bae4" },
  }),
  indigo: createHue({
    lineColor: "#3c4470",
    ownColor: "#414aa1",
    pictogramColor: "#707ff1",
    groundColors: { light: "#d0d7f8", medium: "#bac5f2", deep: "#a5b1e8" },
  }),
  violet: createHue({
    lineColor: "#513d68",
    ownColor: "#683b92",
    pictogramColor: "#a768e4",
    groundColors: { light: "#e0d2f2", medium: "#d1bdea", deep: "#c0a8de" },
  }),
  magenta: createHue({
    lineColor: "#603758",
    ownColor: "#823073",
    pictogramColor: "#d55cbf",
    groundColors: { light: "#edcfe5", medium: "#e3b8d8", deep: "#d5a1c9" },
  }),
  rose: createHue({
    lineColor: "#693542",
    // 背景の色相のまま濃くすると、間違いの赤と見間違えるので、紫へ寄せる。
    ownColor: "#8a2b60",
    pictogramColor: "#e95c91",
    groundColors: { light: "#f4cdd5", medium: "#edb6c2", deep: "#e19fad" },
  }),
} as const;
