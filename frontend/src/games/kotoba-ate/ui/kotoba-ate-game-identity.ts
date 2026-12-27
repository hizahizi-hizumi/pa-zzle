import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/kotoba-ate/assets/pictogram.svg?raw";
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import { kotobaAteGroundDesign } from "@/games/kotoba-ate/ui/kotoba-ate-ground-design";

export const kotobaAteGameIdentity = {
  name: KOTOBA_ATE_DISPLAY_NAME,
  svg,
  groundDesign: kotobaAteGroundDesign,
} satisfies GameIdentity;
