import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/make-24/assets/ground-motif.svg";

export const make24GroundDesign = {
  motifUrl,
  groundColor: "#cbd5ee",
  lineColor: "#3a57a8",
  ownColor: "oklch(0.5 0.16 251)",
  partColors: {
    // 使い終えた数の跡を、斜めに塗り分けた背景の濃い側の上でも、背景と見分けられる濃さにする。
    spent:
      "color-mix(in oklab, var(--play-ground-color) 74%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
