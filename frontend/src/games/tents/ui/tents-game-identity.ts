import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/tents/assets/pictogram.svg?raw";
import { TENTS_DISPLAY_NAME } from "@/games/tents/display-name";
import { tentsGroundDesign } from "@/games/tents/ui/tents-ground-design";

export const tentsGameIdentity = {
  name: TENTS_DISPLAY_NAME,
  svg,
  groundDesign: tentsGroundDesign,
} satisfies GameIdentity;
