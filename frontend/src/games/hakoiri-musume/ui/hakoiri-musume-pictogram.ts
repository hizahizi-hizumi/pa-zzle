import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/hakoiri-musume/assets/pictogram.svg?raw";
import { hakoiriMusumeGroundDesign } from "@/games/hakoiri-musume/ui/hakoiri-musume-ground-design";

export const hakoiriMusumePictogram = {
  svg,
  groundDesign: hakoiriMusumeGroundDesign,
} satisfies GamePictogramSource;
