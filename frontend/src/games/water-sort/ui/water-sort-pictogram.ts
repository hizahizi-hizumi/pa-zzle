import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/water-sort/assets/pictogram.svg?raw";
import { waterSortGroundDesign } from "@/games/water-sort/ui/water-sort-ground-design";

export const waterSortPictogram = {
  svg,
  groundDesign: waterSortGroundDesign,
} satisfies GamePictogramSource;
