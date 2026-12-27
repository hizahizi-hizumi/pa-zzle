import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/fleet-puzzle/assets/pictogram.svg?raw";
import { fleetPuzzleGroundDesign } from "@/games/fleet-puzzle/ui/fleet-puzzle-ground-design";

export const fleetPuzzlePictogram = {
  svg,
  groundDesign: fleetPuzzleGroundDesign,
} satisfies GamePictogramSource;
