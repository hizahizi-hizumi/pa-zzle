import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/takuzu/assets/pictogram.svg?raw";
import { takuzuGroundDesign } from "@/games/takuzu/ui/takuzu-ground-design";

export const takuzuPictogram = {
  svg,
  groundDesign: takuzuGroundDesign,
} satisfies GamePictogramSource;
