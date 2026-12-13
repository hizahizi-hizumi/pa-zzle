import type { SlidePuzzleTile } from "@/games/slide-puzzle/puzzle/state";

export type SlidePuzzleTileCueKind = "landed" | "hint" | "recall";

export type SlidePuzzleTileCue = {
  tile: SlidePuzzleTile;
  kind: SlidePuzzleTileCueKind;
  id: number;
  pointed?: boolean;
};
