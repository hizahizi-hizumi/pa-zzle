import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/takuzu/assets/pictogram.svg?raw";
import { TAKUZU_DISPLAY_NAME } from "@/games/takuzu/display-name";
import { takuzuGroundDesign } from "@/games/takuzu/ui/takuzu-ground-design";

export const takuzuGameIdentity = {
  name: TAKUZU_DISPLAY_NAME,
  svg,
  groundDesign: takuzuGroundDesign,
} satisfies GameIdentity;
