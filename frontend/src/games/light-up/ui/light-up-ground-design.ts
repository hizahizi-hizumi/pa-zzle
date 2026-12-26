import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/light-up/assets/ground-motif.svg";

export const lightUpGroundDesign = {
  motifUrl,
  groundColor: "#b9c6dc",
  lineColor: "#143c7c",
  ownColor: "oklch(0.5 0.16 251)",
  partColors: {
    rule: "color-mix(in oklab, transparent 62%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
