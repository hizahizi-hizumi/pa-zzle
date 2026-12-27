import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/fleet-puzzle/assets/pictogram.svg?raw";
import { FLEET_PUZZLE_DISPLAY_NAME } from "@/games/fleet-puzzle/display-name";
import { fleetPuzzleGroundDesign } from "@/games/fleet-puzzle/ui/fleet-puzzle-ground-design";

export const fleetPuzzleGameIdentity = {
  name: FLEET_PUZZLE_DISPLAY_NAME,
  svg,
  groundDesign: fleetPuzzleGroundDesign,
} satisfies GameIdentity;
