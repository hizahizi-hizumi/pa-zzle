import type { BoardPoint } from "@/games/bridges/ui/board/board-geometry";

export type BridgesFigureGuide = {
  island: number;
  edges: readonly number[];
  aimEdge: number | null;
  previewEdge: number | null;
};

export type BridgesBlockedAttempt = { edge: number; island: number };

/**
 * 板の寸法。図の寸法はマス幅を 1 とした値。
 * - `single`・`double`: 1本・2本の橋の板1枚の幅。
 * - `spacing`: 2本の橋の2枚の板の中心どうしの間隔。
 */
export type PlankLayout = {
  single: number;
  double: number;
  spacing: number;
  seams: boolean;
};

export type LitDeckWave = {
  depth: number;
  origin: BoardPoint | null;
};
