import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/tsume-shogi/assets/pictogram.svg?raw";
import { TSUME_SHOGI_DISPLAY_NAME } from "@/games/tsume-shogi/display-name";
import { tsumeShogiGroundDesign } from "@/games/tsume-shogi/ui/tsume-shogi-ground-design";

export const tsumeShogiGameIdentity = {
  name: TSUME_SHOGI_DISPLAY_NAME,
  svg,
  groundDesign: tsumeShogiGroundDesign,
} satisfies GameIdentity;
