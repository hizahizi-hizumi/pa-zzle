import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/line-connect/assets/pictogram.svg?raw";
import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import { lineConnectGroundDesign } from "@/games/line-connect/ui/line-connect-ground-design";

export const lineConnectGameIdentity = {
  name: LINE_CONNECT_DISPLAY_NAME,
  svg,
  groundDesign: lineConnectGroundDesign,
} satisfies GameIdentity;
