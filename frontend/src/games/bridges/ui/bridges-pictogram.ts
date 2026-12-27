import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/bridges/assets/pictogram.svg?raw";
import { bridgesGroundDesign } from "@/games/bridges/ui/bridges-ground-design";

export const bridgesPictogram = {
  svg,
  groundDesign: bridgesGroundDesign,
} satisfies GamePictogramSource;
