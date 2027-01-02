import type { BridgesIslandStatus } from "@/games/bridges/puzzle/rules";
import type { BridgeCount } from "@/games/bridges/puzzle/state";

export type BridgesFigureGuide = {
  island: number;
  edges: readonly number[];
  aimEdge: number | null;
  previewEdge: number | null;
};

/** 離す前に見せていた、次に架かる橋の予告。 */
export type BridgesPreview = {
  opacity: number;
  /** 予告の真ん中に、狙っている辺を示す線を引いていたか。 */
  aimed: boolean;
};

/** 直前の1手で替わった辺と、替わる前の姿。 */
export type BridgesFigureChange = {
  /** 手ごとに変える。 */
  id: number;
  edge: number;
  previousCount: BridgeCount;
  previousIslandStatuses: readonly BridgesIslandStatus[];
  preview: BridgesPreview | null;
};
