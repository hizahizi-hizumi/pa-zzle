import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/loop-puzzle/assets/pictogram.svg?raw";
import { LOOP_PUZZLE_DISPLAY_NAME } from "@/games/loop-puzzle/display-name";
import { loopPuzzleGroundDesign } from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";

export const loopPuzzleGameIdentity = {
  name: LOOP_PUZZLE_DISPLAY_NAME,
  svg,
  groundDesign: loopPuzzleGroundDesign,
} satisfies GameIdentity;
