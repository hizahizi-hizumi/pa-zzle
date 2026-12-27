import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/bridges/assets/pictogram.svg?raw";
import { BRIDGES_DISPLAY_NAME } from "@/games/bridges/display-name";
import { bridgesGroundDesign } from "@/games/bridges/ui/bridges-ground-design";

export const bridgesGameIdentity = {
  name: BRIDGES_DISPLAY_NAME,
  svg,
  groundDesign: bridgesGroundDesign,
} satisfies GameIdentity;
