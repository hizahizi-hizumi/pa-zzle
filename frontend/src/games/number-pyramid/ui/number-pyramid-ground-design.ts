import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const numberPyramidGroundDesign = {
  ...playPalette.ochre.deep,
} as const satisfies PlayGroundDesign;
