import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/kotoba-ate/assets/ground-motif.svg";

export const kotobaAteGroundDesign = {
  motifUrl,
  groundColor: "#b5cbd3",
  lineColor: "#2b5261",
  ownColor: "oklch(0.48 0.1 232)",
} as const satisfies PlayGroundDesign;
