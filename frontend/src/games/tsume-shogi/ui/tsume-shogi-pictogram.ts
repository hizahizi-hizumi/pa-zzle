import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/tsume-shogi/assets/pictogram.svg?raw";
import { tsumeShogiGroundDesign } from "@/games/tsume-shogi/ui/tsume-shogi-ground-design";

export const tsumeShogiPictogram = {
  svg,
  groundDesign: tsumeShogiGroundDesign,
} satisfies GamePictogramSource;
