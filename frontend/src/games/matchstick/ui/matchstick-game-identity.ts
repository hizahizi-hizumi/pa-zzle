import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/matchstick/assets/pictogram.svg?raw";
import { MATCHSTICK_DISPLAY_NAME } from "@/games/matchstick/display-name";
import { matchstickGroundDesign } from "@/games/matchstick/ui/matchstick-ground-design";

export const matchstickGameIdentity = {
  name: MATCHSTICK_DISPLAY_NAME,
  svg,
  groundDesign: matchstickGroundDesign,
} satisfies GameIdentity;
