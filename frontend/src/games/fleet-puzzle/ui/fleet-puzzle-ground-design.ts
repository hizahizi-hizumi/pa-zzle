import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const fleetPuzzleGroundDesign = {
  ...playPalette.blue.deep,
} as const satisfies PlayGroundDesign;
