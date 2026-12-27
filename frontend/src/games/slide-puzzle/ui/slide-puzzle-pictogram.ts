import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/slide-puzzle/assets/pictogram.svg?raw";
import { slidePuzzleGroundDesign } from "@/games/slide-puzzle/ui/slide-puzzle-ground-design";

export const slidePuzzlePictogram = {
  svg,
  groundDesign: slidePuzzleGroundDesign,
} satisfies GamePictogramSource;
