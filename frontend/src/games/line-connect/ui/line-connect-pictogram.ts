import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/line-connect/assets/pictogram.svg?raw";
import { lineConnectGroundDesign } from "@/games/line-connect/ui/line-connect-ground-design";

export const lineConnectPictogram = {
  svg,
  groundDesign: lineConnectGroundDesign,
} satisfies GamePictogramSource;
