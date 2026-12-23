import type { Make24World } from "@/games/make-24/ui/worlds/world-contract";
import { FireworkBoard } from "@/games/make-24/ui/worlds/world-d/FireworkBoard";
import { NightRiver } from "@/games/make-24/ui/worlds/world-d/NightRiver";
import { palette } from "@/games/make-24/ui/worlds/world-d/scene";

/** 夏の夜の花火師。 */
export const world: Make24World = {
  ground: { color: palette.sky, bottomColor: palette.bench, tone: "dark" },
  Backdrop: NightRiver,
  Board: FireworkBoard,
};
