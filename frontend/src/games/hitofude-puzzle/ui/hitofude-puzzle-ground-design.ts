import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/hitofude-puzzle/assets/ground-motif.svg";

export const hitofudePuzzleGroundDesign = {
  motifUrl,
  motifReachesHeading: true,
  groundColor: "#bcd8d3",
  lineColor: "#1f6f6b",
  ownColor: "oklch(0.48 0.085 187)",
  partColors: {
    // 通れないマスの面なので、盤の線の中でひと目で分かる濃さにする。
    recess:
      "color-mix(in oklab, var(--play-ground-color) 50%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
