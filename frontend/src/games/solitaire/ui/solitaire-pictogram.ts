import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/solitaire/assets/pictogram.svg?raw";
import { solitaireGroundDesign } from "@/games/solitaire/ui/solitaire-ground-design";

export const solitairePictogram = {
  svg,
  groundDesign: solitaireGroundDesign,
} satisfies GamePictogramSource;
