import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/fukumenzan/assets/pictogram.svg?raw";
import { FUKUMENZAN_DISPLAY_NAME } from "@/games/fukumenzan/display-name";
import { fukumenzanGroundDesign } from "@/games/fukumenzan/ui/fukumenzan-ground-design";

export const fukumenzanGameIdentity = {
  name: FUKUMENZAN_DISPLAY_NAME,
  svg,
  groundDesign: fukumenzanGroundDesign,
} satisfies GameIdentity;
