import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/slide-puzzle/assets/pictogram.svg?raw";
import { SLIDE_PUZZLE_DISPLAY_NAME } from "@/games/slide-puzzle/display-name";
import { slidePuzzleGroundDesign } from "@/games/slide-puzzle/ui/slide-puzzle-ground-design";

export const slidePuzzleGameIdentity = {
  name: SLIDE_PUZZLE_DISPLAY_NAME,
  svg,
  groundDesign: slidePuzzleGroundDesign,
} satisfies GameIdentity;
