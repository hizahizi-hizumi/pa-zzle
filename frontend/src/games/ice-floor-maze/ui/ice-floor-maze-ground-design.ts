import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const iceFloorMazeGroundDesign = {
  ...playPalette.water.light,
} as const satisfies PlayGroundDesign;
