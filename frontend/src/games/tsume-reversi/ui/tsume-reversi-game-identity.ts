import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/tsume-reversi/assets/pictogram.svg?raw";
import { TSUME_REVERSI_DISPLAY_NAME } from "@/games/tsume-reversi/display-name";
import { tsumeReversiGroundDesign } from "@/games/tsume-reversi/ui/tsume-reversi-ground-design";

export const tsumeReversiGameIdentity = {
  name: TSUME_REVERSI_DISPLAY_NAME,
  svg,
  groundDesign: tsumeReversiGroundDesign,
} satisfies GameIdentity;
