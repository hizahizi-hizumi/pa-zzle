import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/packing-puzzle/assets/pictogram.svg?raw";
import { packingPuzzleGroundDesign } from "@/games/packing-puzzle/ui/packing-puzzle-ground-design";

export const packingPuzzlePictogram = {
  svg,
  groundDesign: packingPuzzleGroundDesign,
} satisfies GamePictogramSource;
