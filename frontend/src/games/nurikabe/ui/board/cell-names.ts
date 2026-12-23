import type { NurikabeCell } from "@/games/nurikabe/puzzle/board";

export const nurikabeCellNames = {
  blank: "空白",
  sea: "壁",
  island: "島の印",
} as const satisfies Record<NurikabeCell, string>;
