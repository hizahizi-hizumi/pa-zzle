import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/solitaire/assets/pictogram.svg?raw";
import { SOLITAIRE_DISPLAY_NAME } from "@/games/solitaire/display-name";
import { solitaireGroundDesign } from "@/games/solitaire/ui/solitaire-ground-design";

export const solitaireGameIdentity = {
  name: SOLITAIRE_DISPLAY_NAME,
  svg,
  groundDesign: solitaireGroundDesign,
} satisfies GameIdentity;
