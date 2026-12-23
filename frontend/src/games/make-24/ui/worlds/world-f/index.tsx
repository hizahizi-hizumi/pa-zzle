import type { Make24World } from "@/games/make-24/ui/worlds/world-contract";
import { TableBackdrop } from "@/games/make-24/ui/worlds/world-f/TableBackdrop";
import { TableBoard } from "@/games/make-24/ui/worlds/world-f/TableBoard";
import { tableColors } from "@/games/make-24/ui/worlds/world-f/table-colors";

export const world: Make24World = {
  ground: { color: tableColors.felt, tone: "dark" },
  Backdrop: TableBackdrop,
  Board: TableBoard,
};
