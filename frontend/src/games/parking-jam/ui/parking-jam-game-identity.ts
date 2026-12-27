import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/parking-jam/assets/pictogram.svg?raw";
import { PARKING_JAM_DISPLAY_NAME } from "@/games/parking-jam/display-name";
import { parkingJamGroundDesign } from "@/games/parking-jam/ui/parking-jam-ground-design";

export const parkingJamGameIdentity = {
  name: PARKING_JAM_DISPLAY_NAME,
  svg,
  groundDesign: parkingJamGroundDesign,
} satisfies GameIdentity;
