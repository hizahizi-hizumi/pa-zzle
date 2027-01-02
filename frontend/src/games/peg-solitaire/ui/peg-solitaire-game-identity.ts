import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/peg-solitaire/assets/pictogram.svg?raw";
import { PEG_SOLITAIRE_DISPLAY_NAME } from "@/games/peg-solitaire/display-name";
import { pegSolitaireGroundDesign } from "@/games/peg-solitaire/ui/peg-solitaire-ground-design";

export const pegSolitaireGameIdentity = {
  name: PEG_SOLITAIRE_DISPLAY_NAME,
  svg,
  groundDesign: pegSolitaireGroundDesign,
} satisfies GameIdentity;
