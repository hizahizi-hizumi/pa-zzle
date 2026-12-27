import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/make-24/assets/pictogram.svg?raw";
import { make24GroundDesign } from "@/games/make-24/ui/make-24-ground-design";

export const make24Pictogram = {
  svg,
  groundDesign: make24GroundDesign,
} satisfies GamePictogramSource;
