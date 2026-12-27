import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/ice-floor-maze/assets/pictogram.svg?raw";
import { iceFloorMazeGroundDesign } from "@/games/ice-floor-maze/ui/ice-floor-maze-ground-design";

export const iceFloorMazePictogram = {
  svg,
  groundDesign: iceFloorMazeGroundDesign,
} satisfies GamePictogramSource;
