import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/shuttle-parking/assets/pictogram.svg?raw";
import { SHUTTLE_PARKING_DISPLAY_NAME } from "@/games/shuttle-parking/display-name";
import { shuttleParkingGroundDesign } from "@/games/shuttle-parking/ui/shuttle-parking-ground-design";

export const shuttleParkingGameIdentity = {
  name: SHUTTLE_PARKING_DISPLAY_NAME,
  svg,
  groundDesign: shuttleParkingGroundDesign,
} satisfies GameIdentity;
