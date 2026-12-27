import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/pearl-loop/assets/pictogram.svg?raw";
import { pearlLoopGroundDesign } from "@/games/pearl-loop/ui/pearl-loop-ground-design";

export const pearlLoopPictogram = {
  svg,
  groundDesign: pearlLoopGroundDesign,
} satisfies GamePictogramSource;
