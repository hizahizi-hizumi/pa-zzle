import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const skyscrapersGroundDesign = {
  ...playPalette.green.light,
} as const satisfies PlayGroundDesign;
