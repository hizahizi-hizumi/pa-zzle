import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/hitofude-puzzle/assets/pictogram.svg?raw";
import { hitofudePuzzleGroundDesign } from "@/games/hitofude-puzzle/ui/hitofude-puzzle-ground-design";

export const hitofudePuzzlePictogram = {
  svg,
  groundDesign: hitofudePuzzleGroundDesign,
} satisfies GamePictogramSource;
