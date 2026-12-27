import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const shuttleParkingGroundDesign = {
  ...playPalette.wood.light,
} as const satisfies PlayGroundDesign;
