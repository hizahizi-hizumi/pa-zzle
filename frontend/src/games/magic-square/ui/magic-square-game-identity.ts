import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/magic-square/assets/pictogram.svg?raw";
import { MAGIC_SQUARE_DISPLAY_NAME } from "@/games/magic-square/display-name";
import { magicSquareGroundDesign } from "@/games/magic-square/ui/magic-square-ground-design";

export const magicSquareGameIdentity = {
  name: MAGIC_SQUARE_DISPLAY_NAME,
  svg,
  groundDesign: magicSquareGroundDesign,
} satisfies GameIdentity;
