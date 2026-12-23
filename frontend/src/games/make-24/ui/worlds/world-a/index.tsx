import { FoundryBackdrop } from "@/games/make-24/ui/worlds/world-a/FoundryBackdrop";
import { FoundryBoard } from "@/games/make-24/ui/worlds/world-a/FoundryBoard";
import { SAND } from "@/games/make-24/ui/worlds/world-a/heat-colors";
import type { Make24World } from "@/games/make-24/ui/worlds/world-contract";

export const world: Make24World = {
  ground: { color: SAND, tone: "dark" },
  Backdrop: FoundryBackdrop,
  Board: FoundryBoard,
};
