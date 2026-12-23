import { DraftingPaper } from "@/games/make-24/ui/worlds/world-b/DraftingPaper";
import { WatchBoard } from "@/games/make-24/ui/worlds/world-b/WatchBoard";
import { watchColors } from "@/games/make-24/ui/worlds/world-b/watch-colors";
import type { Make24World } from "@/games/make-24/ui/worlds/world-contract";

export const world: Make24World = {
  ground: { color: watchColors.paper, tone: "light" },
  Backdrop: DraftingPaper,
  Board: WatchBoard,
};
