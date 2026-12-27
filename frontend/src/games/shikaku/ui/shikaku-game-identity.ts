import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/shikaku/assets/pictogram.svg?raw";
import { SHIKAKU_DISPLAY_NAME } from "@/games/shikaku/display-name";
import { shikakuGroundDesign } from "@/games/shikaku/ui/shikaku-ground-design";

export const shikakuGameIdentity = {
  name: SHIKAKU_DISPLAY_NAME,
  svg,
  groundDesign: shikakuGroundDesign,
} satisfies GameIdentity;
