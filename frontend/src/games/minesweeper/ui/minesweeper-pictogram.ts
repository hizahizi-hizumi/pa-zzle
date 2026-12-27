import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/minesweeper/assets/pictogram.svg?raw";
import { minesweeperGroundDesign } from "@/games/minesweeper/ui/minesweeper-ground-design";

export const minesweeperPictogram = {
  svg,
  groundDesign: minesweeperGroundDesign,
} satisfies GamePictogramSource;
