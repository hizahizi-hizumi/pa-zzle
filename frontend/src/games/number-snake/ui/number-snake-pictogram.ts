import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/number-snake/assets/pictogram.svg?raw";
import { numberSnakeGroundDesign } from "@/games/number-snake/ui/number-snake-ground-design";

export const numberSnakePictogram = {
  svg,
  groundDesign: numberSnakeGroundDesign,
} satisfies GamePictogramSource;
