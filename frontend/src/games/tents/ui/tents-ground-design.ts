import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/tents/assets/ground-motif.svg";

export const tentsGroundDesign = {
  motifUrl,
  groundColor: "#bccf9a",
  lineColor: "#48682a",
  ownColor: "oklch(0.54 0.15 47)",
  partColors: {
    board: "#f4e7c8",
    rule: "color-mix(in oklab, transparent 74%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
