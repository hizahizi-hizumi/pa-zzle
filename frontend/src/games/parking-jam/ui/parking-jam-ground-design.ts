import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const parkingJamGroundDesign = {
  ...playPalette.blue.light,
} as const satisfies PlayGroundDesign;
