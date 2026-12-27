import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/skyscrapers/assets/pictogram.svg?raw";
import { skyscrapersGroundDesign } from "@/games/skyscrapers/ui/skyscrapers-ground-design";

export const skyscrapersPictogram = {
  svg,
  groundDesign: skyscrapersGroundDesign,
} satisfies GamePictogramSource;
