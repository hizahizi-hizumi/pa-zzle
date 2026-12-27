import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/kotoba-ate/assets/pictogram.svg?raw";
import { kotobaAteGroundDesign } from "@/games/kotoba-ate/ui/kotoba-ate-ground-design";

export const kotobaAtePictogram = {
  svg,
  groundDesign: kotobaAteGroundDesign,
} satisfies GamePictogramSource;
