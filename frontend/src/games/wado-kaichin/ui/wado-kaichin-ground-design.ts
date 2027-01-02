import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const wadoKaichinGroundDesign = {
  ...playPalette.ochre.deep,
} as const satisfies PlayGroundDesign;
