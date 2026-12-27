import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/light-up/assets/pictogram.svg?raw";
import { lightUpGroundDesign } from "@/games/light-up/ui/light-up-ground-design";

export const lightUpPictogram = {
  svg,
  groundDesign: lightUpGroundDesign,
} satisfies GamePictogramSource;
