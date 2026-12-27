import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/shikaku/assets/pictogram.svg?raw";
import { shikakuGroundDesign } from "@/games/shikaku/ui/shikaku-ground-design";

export const shikakuPictogram = {
  svg,
  groundDesign: shikakuGroundDesign,
} satisfies GamePictogramSource;
