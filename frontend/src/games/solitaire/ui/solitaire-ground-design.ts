import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/solitaire/assets/ground-motif.svg";

export const solitaireGroundDesign = {
  motifUrl,
  lineColor: "#1f5637",
} as const satisfies PlayGroundDesign;
