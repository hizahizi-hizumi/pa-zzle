import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/nurikabe/assets/pictogram.svg?raw";
import { nurikabeGroundDesign } from "@/games/nurikabe/ui/nurikabe-ground-design";

export const nurikabePictogram = {
  svg,
  groundDesign: nurikabeGroundDesign,
} satisfies GamePictogramSource;
