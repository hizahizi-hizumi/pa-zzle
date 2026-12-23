import type { Make24World } from "@/games/make-24/ui/worlds/world-contract";
import { YardBackdrop } from "@/games/make-24/ui/worlds/world-e/YardBackdrop";
import { YardBoard } from "@/games/make-24/ui/worlds/world-e/YardBoard";
import { yardColors } from "@/games/make-24/ui/worlds/world-e/yard-colors";

/** 朝の貨物操車場。2両をつないで列車を延ばし、24番線から送り出す。 */
export const world: Make24World = {
  ground: { color: yardColors.ballast, tone: "light" },
  Backdrop: YardBackdrop,
  Board: YardBoard,
};
