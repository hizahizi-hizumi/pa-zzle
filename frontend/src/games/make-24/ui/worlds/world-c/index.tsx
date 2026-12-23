import { BlackboardBoard } from "@/games/make-24/ui/worlds/world-c/BlackboardBoard";
import { BlackboardGround } from "@/games/make-24/ui/worlds/world-c/BlackboardGround";
import {
  BOARD_GREEN,
  TRAY_WOOD,
} from "@/games/make-24/ui/worlds/world-c/palette";
import type { Make24World } from "@/games/make-24/ui/worlds/world-contract";

export const world: Make24World = {
  ground: { color: BOARD_GREEN, bottomColor: TRAY_WOOD, tone: "dark" },
  Backdrop: BlackboardGround,
  Board: BlackboardBoard,
};
