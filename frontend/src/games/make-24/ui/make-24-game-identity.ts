import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/make-24/assets/pictogram.svg?raw";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import { make24GroundDesign } from "@/games/make-24/ui/make-24-ground-design";

export const make24GameIdentity = {
  name: MAKE_24_DISPLAY_NAME,
  svg,
  groundDesign: make24GroundDesign,
} satisfies GameIdentity;
