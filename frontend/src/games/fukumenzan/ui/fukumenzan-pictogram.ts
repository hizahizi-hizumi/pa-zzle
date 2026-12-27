import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/fukumenzan/assets/pictogram.svg?raw";
import { fukumenzanGroundDesign } from "@/games/fukumenzan/ui/fukumenzan-ground-design";

export const fukumenzanPictogram = {
  svg,
  groundDesign: fukumenzanGroundDesign,
} satisfies GamePictogramSource;
