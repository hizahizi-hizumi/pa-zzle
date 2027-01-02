import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/number-pyramid/assets/pictogram.svg?raw";
import { NUMBER_PYRAMID_DISPLAY_NAME } from "@/games/number-pyramid/display-name";
import { numberPyramidGroundDesign } from "@/games/number-pyramid/ui/number-pyramid-ground-design";

export const numberPyramidGameIdentity = {
  name: NUMBER_PYRAMID_DISPLAY_NAME,
  svg,
  groundDesign: numberPyramidGroundDesign,
} satisfies GameIdentity;
