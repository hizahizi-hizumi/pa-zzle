import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/hitofude-puzzle/assets/ground-motif.svg";

export const hitofudePuzzleGroundDesign = {
  motifUrl,
  lineColor: "#1f6f6b",
} as const satisfies PlayGroundDesign;
