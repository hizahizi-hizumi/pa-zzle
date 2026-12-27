import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/hakoiri-musume/assets/pictogram.svg?raw";
import { HAKOIRI_MUSUME_DISPLAY_NAME } from "@/games/hakoiri-musume/display-name";
import { hakoiriMusumeGroundDesign } from "@/games/hakoiri-musume/ui/hakoiri-musume-ground-design";

export const hakoiriMusumeGameIdentity = {
  name: HAKOIRI_MUSUME_DISPLAY_NAME,
  svg,
  groundDesign: hakoiriMusumeGroundDesign,
} satisfies GameIdentity;
