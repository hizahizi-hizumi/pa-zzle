import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/tangram/assets/pictogram.svg?raw";
import { TANGRAM_DISPLAY_NAME } from "@/games/tangram/display-name";
import { tangramGroundDesign } from "@/games/tangram/ui/tangram-ground-design";

export const tangramGameIdentity = {
  name: TANGRAM_DISPLAY_NAME,
  svg,
  groundDesign: tangramGroundDesign,
} satisfies GameIdentity;
