import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/pearl-loop/assets/pictogram.svg?raw";
import { PEARL_LOOP_DISPLAY_NAME } from "@/games/pearl-loop/display-name";
import { pearlLoopGroundDesign } from "@/games/pearl-loop/ui/pearl-loop-ground-design";

export const pearlLoopGameIdentity = {
  name: PEARL_LOOP_DISPLAY_NAME,
  svg,
  groundDesign: pearlLoopGroundDesign,
} satisfies GameIdentity;
