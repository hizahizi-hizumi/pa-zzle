import type { CSSProperties } from "react";

import {
  isLineWorld,
  type PictureWorld,
} from "@/games/slide-puzzle/ui/prototype/world";

/** 枠は盤面の大きさを変えないよう、外側へ描く。 */
export function getTrayStyle(world: PictureWorld): CSSProperties {
  return {
    background: isLineWorld(world) ? "#b3a48f" : "#4b647f",
    borderRadius: "4px",
    boxShadow: "0 0 0 8px #fffdf8",
  };
}
