import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const ropeUntangleGroundDesign = {
  ...playPalette.ochre.deep,
} as const satisfies PlayGroundDesign;
