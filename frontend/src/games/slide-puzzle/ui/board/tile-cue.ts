import type { SlidePuzzleTile } from "@/games/slide-puzzle/puzzle/state";

export type SlidePuzzleTileCueKind = "landed" | "hint" | "recall";

export type SlidePuzzleTileCue = {
  tile: SlidePuzzleTile;
  kind: SlidePuzzleTileCueKind;
  // 同じタイルの同じ合図でも再実行するための識別子。
  id: number;
  pointed?: boolean;
};
