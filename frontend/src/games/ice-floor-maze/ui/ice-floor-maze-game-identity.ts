import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/ice-floor-maze/assets/pictogram.svg?raw";
import { ICE_FLOOR_MAZE_DISPLAY_NAME } from "@/games/ice-floor-maze/display-name";
import { iceFloorMazeGroundDesign } from "@/games/ice-floor-maze/ui/ice-floor-maze-ground-design";

export const iceFloorMazeGameIdentity = {
  name: ICE_FLOOR_MAZE_DISPLAY_NAME,
  svg,
  groundDesign: iceFloorMazeGroundDesign,
} satisfies GameIdentity;
