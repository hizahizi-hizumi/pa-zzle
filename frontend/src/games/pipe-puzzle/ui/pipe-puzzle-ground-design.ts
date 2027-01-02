import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const pipePuzzleGroundDesign = {
  ...playPalette.blue.deep,
} as const satisfies PlayGroundDesign;
