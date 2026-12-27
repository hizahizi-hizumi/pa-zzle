import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/parking-jam/assets/pictogram.svg?raw";
import { parkingJamGroundDesign } from "@/games/parking-jam/ui/parking-jam-ground-design";

export const parkingJamPictogram = {
  svg,
  groundDesign: parkingJamGroundDesign,
} satisfies GamePictogramSource;
