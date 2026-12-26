import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/nanpure/assets/ground-motif.svg";

export const nanpureGroundDesign = {
  motifUrl,
  groundColor: "#dcd5e8",
  lineColor: "#5f4499",
  ownColor: "oklch(0.5 0.19 298)",
} as const satisfies PlayGroundDesign;
