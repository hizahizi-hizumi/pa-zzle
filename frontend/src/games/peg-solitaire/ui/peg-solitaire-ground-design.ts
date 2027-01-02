import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const pegSolitaireGroundDesign = {
  ...playPalette.ochre.deep,
} as const satisfies PlayGroundDesign;
