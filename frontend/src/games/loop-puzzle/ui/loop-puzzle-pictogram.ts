import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/loop-puzzle/assets/pictogram.svg?raw";
import { loopPuzzleGroundDesign } from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";

export const loopPuzzlePictogram = {
  svg,
  groundDesign: loopPuzzleGroundDesign,
} satisfies GamePictogramSource;
