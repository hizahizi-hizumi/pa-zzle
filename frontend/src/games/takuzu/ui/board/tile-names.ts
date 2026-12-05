import type { TakuzuTile } from "@/games/takuzu/puzzle/board";

/** 画面の文と読み上げで使う、数字の呼び名。 */
export const takuzuTileNames = {
  a: "0",
  b: "1",
} as const satisfies Record<TakuzuTile, string>;
