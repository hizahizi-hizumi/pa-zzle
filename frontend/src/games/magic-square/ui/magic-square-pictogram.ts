import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/magic-square/assets/pictogram.svg?raw";
import { magicSquareGroundDesign } from "@/games/magic-square/ui/magic-square-ground-design";

export const magicSquarePictogram = {
  svg,
  groundDesign: magicSquareGroundDesign,
} satisfies GamePictogramSource;
