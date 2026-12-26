import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/line-connect/assets/ground-motif.svg";

export const lineConnectGroundDesign = {
  motifUrl,
  motifReachesHeading: true,
  groundColor: "#ecc4c0",
  lineColor: "#8c3346",
  ownColor: "oklch(0.53 0.19 356)",
  partColors: {
    board: "#fdf3f0",
    // 計算した色は、桃色の布と、3の線で埋まったマスの上で見分けられない。
    rule: "#dab2b4",
  },
} as const satisfies PlayGroundDesign;
