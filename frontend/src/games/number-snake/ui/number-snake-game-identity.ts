import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/number-snake/assets/pictogram.svg?raw";
import { NUMBER_SNAKE_DISPLAY_NAME } from "@/games/number-snake/display-name";
import { numberSnakeGroundDesign } from "@/games/number-snake/ui/number-snake-ground-design";

export const numberSnakeGameIdentity = {
  name: NUMBER_SNAKE_DISPLAY_NAME,
  svg,
  groundDesign: numberSnakeGroundDesign,
} satisfies GameIdentity;
