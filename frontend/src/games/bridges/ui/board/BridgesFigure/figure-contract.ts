import type { BoardPoint } from "@/games/bridges/ui/board/board-geometry";

export type BridgesFigureGuide = {
  island: number;
  edges: readonly number[];
  aimEdge: number | null;
  previewEdge: number | null;
};

export type BridgesBlockedAttempt = { edge: number; island: number };

export type LitDeckWave = {
  depth: number;
  origin: BoardPoint | null;
};
