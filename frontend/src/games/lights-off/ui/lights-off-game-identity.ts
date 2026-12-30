import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/lights-off/assets/pictogram.svg?raw";
import { LIGHTS_OFF_DISPLAY_NAME } from "@/games/lights-off/display-name";
import { lightsOffGroundDesign } from "@/games/lights-off/ui/lights-off-ground-design";

export const lightsOffGameIdentity = {
  name: LIGHTS_OFF_DISPLAY_NAME,
  svg,
  groundDesign: lightsOffGroundDesign,
} satisfies GameIdentity;
