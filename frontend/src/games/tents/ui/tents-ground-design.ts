import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/tents/assets/ground-motif.svg";

export const tentsGroundDesign = {
  motifUrl,
  groundColor: "#bccf9a",
  lineColor: "#48682a",
  ownColor: "oklch(0.54 0.15 47)",
} as const satisfies PlayGroundDesign;
