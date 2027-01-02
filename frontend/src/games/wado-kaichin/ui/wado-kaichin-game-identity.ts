import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/wado-kaichin/assets/pictogram.svg?raw";
import { WADO_KAICHIN_DISPLAY_NAME } from "@/games/wado-kaichin/display-name";
import { wadoKaichinGroundDesign } from "@/games/wado-kaichin/ui/wado-kaichin-ground-design";

export const wadoKaichinGameIdentity = {
  name: WADO_KAICHIN_DISPLAY_NAME,
  svg,
  groundDesign: wadoKaichinGroundDesign,
} satisfies GameIdentity;
