import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/tsume-shogi/assets/ground-motif.svg";

export const tsumeShogiGroundDesign = {
  motifUrl,
  groundColor: "#deba80",
  lineColor: "#6b4417",
  ownColor: "oklch(0.52 0.11 75)",
  partColors: {
    // 木の色は鮮やかで、線の色を共通の割合で重ねると暗く沈む。
    "ground-cut": "color-mix(in srgb, #6b4417 7%, #deba80)",
    recess: "#cfa468",
  },
} as const satisfies PlayGroundDesign;
