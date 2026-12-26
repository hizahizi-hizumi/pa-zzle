import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/solitaire/assets/ground-motif.svg";

export const solitaireGroundDesign = {
  motifUrl,
  groundColor: "#8fb8a0",
  lineColor: "#1f5637",
  ownColor: "oklch(0.48 0.13 149)",
} as const satisfies PlayGroundDesign;
