import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const lightsOffGroundDesign = {
  ...playPalette.violet.medium,
} as const satisfies PlayGroundDesign;
