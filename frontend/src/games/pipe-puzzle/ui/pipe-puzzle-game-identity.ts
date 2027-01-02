import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/pipe-puzzle/assets/pictogram.svg?raw";
import { PIPE_PUZZLE_DISPLAY_NAME } from "@/games/pipe-puzzle/display-name";
import { pipePuzzleGroundDesign } from "@/games/pipe-puzzle/ui/pipe-puzzle-ground-design";

export const pipePuzzleGameIdentity = {
  name: PIPE_PUZZLE_DISPLAY_NAME,
  svg,
  groundDesign: pipePuzzleGroundDesign,
} satisfies GameIdentity;
