import { SampleBackdrop } from "@/games/make-24/ui/worlds/sample/SampleBackdrop";
import { SampleBoard } from "@/games/make-24/ui/worlds/sample/SampleBoard";
import type { Make24World } from "@/games/make-24/ui/worlds/world-contract";

export const sampleWorld: Make24World = {
  ground: { color: "#e3e6ea", tone: "light" },
  Backdrop: SampleBackdrop,
  Board: SampleBoard,
};
