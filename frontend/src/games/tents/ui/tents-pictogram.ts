import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/tents/assets/pictogram.svg?raw";
import { tentsGroundDesign } from "@/games/tents/ui/tents-ground-design";

export const tentsPictogram = {
  svg,
  groundDesign: tentsGroundDesign,
} satisfies GamePictogramSource;
