import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const reflectionGroundDesign = {
  ...playPalette.violet.deep,
} as const satisfies PlayGroundDesign;
