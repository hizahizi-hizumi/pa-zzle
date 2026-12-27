import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/shuttle-parking/assets/pictogram.svg?raw";
import { shuttleParkingGroundDesign } from "@/games/shuttle-parking/ui/shuttle-parking-ground-design";

export const shuttleParkingPictogram = {
  svg,
  groundDesign: shuttleParkingGroundDesign,
} satisfies GamePictogramSource;
