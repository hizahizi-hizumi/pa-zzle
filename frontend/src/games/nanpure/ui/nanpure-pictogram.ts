import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/nanpure/assets/pictogram.svg?raw";
import { nanpureGroundDesign } from "@/games/nanpure/ui/nanpure-ground-design";

export const nanpurePictogram = {
  svg,
  groundDesign: nanpureGroundDesign,
} satisfies GamePictogramSource;
