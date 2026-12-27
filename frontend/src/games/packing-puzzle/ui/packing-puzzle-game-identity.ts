import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/packing-puzzle/assets/pictogram.svg?raw";
import { PACKING_PUZZLE_DISPLAY_NAME } from "@/games/packing-puzzle/display-name";
import { packingPuzzleGroundDesign } from "@/games/packing-puzzle/ui/packing-puzzle-ground-design";

export const packingPuzzleGameIdentity = {
  name: PACKING_PUZZLE_DISPLAY_NAME,
  svg,
  groundDesign: packingPuzzleGroundDesign,
} satisfies GameIdentity;
