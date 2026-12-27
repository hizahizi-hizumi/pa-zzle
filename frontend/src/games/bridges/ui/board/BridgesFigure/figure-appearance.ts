import { ISLAND_RADIUS } from "@/games/bridges/ui/board/board-geometry";

/** `litDeck` と `litIsland` の属性値は、演出で光が渡り始める段数として読む。 */
export const bridgesFigureParts = {
  island: "data-bridges-island",
  bridgeEdge: "data-bridges-edge",
  bridgePlank: "data-bridges-plank",
  retracting: "data-bridges-retracting",
  bridgeAxis: "data-bridges-edge-axis",
  blockingBridge: "data-bridges-blocking",
  blockedAttempt: "data-bridges-blocked-attempt",
  litDeck: "data-bridges-lit-deck",
  litIsland: "data-bridges-lit-island",
  guideLine: "data-bridges-guide-line",
  ghostBridge: "data-bridges-ghost",
  openLanes: "data-bridges-open-lanes",
  candidateHint: "data-bridges-candidate-hint",
  pressedEdge: "data-bridges-pressed-edge",
} as const;

export const GRID_DOT_RADIUS = 0.045;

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
