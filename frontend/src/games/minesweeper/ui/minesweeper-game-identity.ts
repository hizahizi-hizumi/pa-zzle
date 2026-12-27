import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/minesweeper/assets/pictogram.svg?raw";
import { MINESWEEPER_DISPLAY_NAME } from "@/games/minesweeper/display-name";
import { minesweeperGroundDesign } from "@/games/minesweeper/ui/minesweeper-ground-design";

export const minesweeperGameIdentity = {
  name: MINESWEEPER_DISPLAY_NAME,
  svg,
  groundDesign: minesweeperGroundDesign,
} satisfies GameIdentity;
