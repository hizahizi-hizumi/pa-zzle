import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/nurikabe/assets/pictogram.svg?raw";
import { NURIKABE_DISPLAY_NAME } from "@/games/nurikabe/display-name";
import { nurikabeGroundDesign } from "@/games/nurikabe/ui/nurikabe-ground-design";

export const nurikabeGameIdentity = {
  name: NURIKABE_DISPLAY_NAME,
  svg,
  groundDesign: nurikabeGroundDesign,
} satisfies GameIdentity;
