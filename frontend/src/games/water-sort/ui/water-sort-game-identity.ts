import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/water-sort/assets/pictogram.svg?raw";
import { WATER_SORT_DISPLAY_NAME } from "@/games/water-sort/display-name";
import { waterSortGroundDesign } from "@/games/water-sort/ui/water-sort-ground-design";

export const waterSortGameIdentity = {
  name: WATER_SORT_DISPLAY_NAME,
  svg,
  groundDesign: waterSortGroundDesign,
} satisfies GameIdentity;
