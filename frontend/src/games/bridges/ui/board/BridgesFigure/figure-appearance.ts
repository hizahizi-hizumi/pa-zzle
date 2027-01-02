import { ISLAND_RADIUS } from "@/games/bridges/ui/board/board-geometry";

export const bridgesFigureParts = {
  island: "data-bridges-island",
  bridgeEdge: "data-bridges-edge",
  bridgePlank: "data-bridges-plank",
  /** 直前の1手で替わる前の姿。 */
  previous: "data-bridges-previous",
  blockingBridge: "data-bridges-blocking",
  /** 直前の1手で外した橋の下から現れる点。 */
  uncoveredDots: "data-bridges-uncovered-dots",
  /** 完成の姿の橋と島。 */
  lit: "data-bridges-lit",
  gridDots: "data-bridges-grid-dots",
  guideLine: "data-bridges-guide-line",
  ghostBridge: "data-bridges-ghost",
  openLanes: "data-bridges-open-lanes",
  candidateHint: "data-bridges-candidate-hint",
  pressedEdge: "data-bridges-pressed-edge",
} as const;

/**
 * 選んだ島と架けられる先を示す線の寸法。スマートフォンの画面の1pxを1とし、広い画面ではマスと一緒に太くする。
 */
export const GUIDE_LINE_PX = {
  candidate: 1.8,
  candidateDash: [5, 4],
  strong: 2.4,
  casingSide: 1.1,
} as const;

export const OVER_RIM_RADIUS = ISLAND_RADIUS - 0.055;
export const OVER_RIM_WIDTH = 0.035;
export const GHOST_EXTRA_WIDTH = 0.08;
export const REMOVAL_EXTRA_WIDTH = 0.04;
export const UNFOCUSED_GUIDE_LINE_OPACITY = 0.6;
export const HOVER_GHOST_OPACITY = 0.6;
export const TARGET_RING_RADIUS = ISLAND_RADIUS + 0.13;
export const FOCUS_RING_RADIUS = ISLAND_RADIUS + 0.14;

export const CLUE_FONT_SIZE = 0.48;
/** SVG の文字基線のブラウザ間差を避け、数字を島の中央へ寄せる。 */
export const CLUE_BASELINE_OFFSET = 0.355;
