import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/skyscrapers/assets/pictogram.svg?raw";
import { SKYSCRAPERS_DISPLAY_NAME } from "@/games/skyscrapers/display-name";
import { skyscrapersGroundDesign } from "@/games/skyscrapers/ui/skyscrapers-ground-design";

export const skyscrapersGameIdentity = {
  name: SKYSCRAPERS_DISPLAY_NAME,
  svg,
  groundDesign: skyscrapersGroundDesign,
} satisfies GameIdentity;
