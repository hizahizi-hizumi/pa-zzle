import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/hitofude-puzzle/assets/pictogram.svg?raw";
import { HITOFUDE_PUZZLE_DISPLAY_NAME } from "@/games/hitofude-puzzle/display-name";
import { hitofudePuzzleGroundDesign } from "@/games/hitofude-puzzle/ui/hitofude-puzzle-ground-design";

export const hitofudePuzzleGameIdentity = {
  name: HITOFUDE_PUZZLE_DISPLAY_NAME,
  svg,
  groundDesign: hitofudePuzzleGroundDesign,
} satisfies GameIdentity;
