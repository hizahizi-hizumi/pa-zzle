import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const solitaireGroundDesign = {
  ...playPalette.green.deep,
} as const satisfies PlayGroundDesign;
