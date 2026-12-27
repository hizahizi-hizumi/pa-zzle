import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/nanpure/assets/pictogram.svg?raw";
import { NANPURE_DISPLAY_NAME } from "@/games/nanpure/display-name";
import { nanpureGroundDesign } from "@/games/nanpure/ui/nanpure-ground-design";

export const nanpureGameIdentity = {
  name: NANPURE_DISPLAY_NAME,
  svg,
  groundDesign: nanpureGroundDesign,
} satisfies GameIdentity;
