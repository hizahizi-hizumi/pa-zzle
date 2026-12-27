import type { TakuzuTile } from "@/games/takuzu/puzzle/board";

export const takuzuTileNames = {
  a: "0",
  b: "1",
} as const satisfies Record<TakuzuTile, string>;
