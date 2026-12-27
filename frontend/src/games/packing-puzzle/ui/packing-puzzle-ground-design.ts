import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const packingPuzzleGroundDesign = {
  ...playPalette.teal.deep,
} as const satisfies PlayGroundDesign;
