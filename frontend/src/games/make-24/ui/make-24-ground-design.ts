import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const make24GroundDesign = {
  ...playPalette.indigo.light,
} as const satisfies PlayGroundDesign;
