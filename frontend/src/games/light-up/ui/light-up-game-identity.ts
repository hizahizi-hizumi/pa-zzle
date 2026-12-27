import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/light-up/assets/pictogram.svg?raw";
import { LIGHT_UP_DISPLAY_NAME } from "@/games/light-up/display-name";
import { lightUpGroundDesign } from "@/games/light-up/ui/light-up-ground-design";

export const lightUpGameIdentity = {
  name: LIGHT_UP_DISPLAY_NAME,
  svg,
  groundDesign: lightUpGroundDesign,
} satisfies GameIdentity;
