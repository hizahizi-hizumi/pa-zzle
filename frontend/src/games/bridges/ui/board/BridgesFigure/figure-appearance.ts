import { ISLAND_RADIUS } from "@/games/bridges/ui/board/board-geometry";

/** 明るい木の色の板の属性値は、演出で光が渡り始める段数として読む。 */
export const bridgesFigureParts = {
  island: "data-bridges-island",
  bridgeEdge: "data-bridges-edge",
  bridgePlank: "data-bridges-plank",
  plankShadow: "data-bridges-plank-shadow",
  retracting: "data-bridges-retracting",
  bridgeAxis: "data-bridges-edge-axis",
  blockingOutline: "data-bridges-blocking",
  blockedAttempt: "data-bridges-blocked-attempt",
  litDeck: "data-bridges-lit-deck",
  rope: "data-bridges-rope",
  candidateHint: "data-bridges-candidate-hint",
  pressedEdge: "data-bridges-pressed-edge",
} as const;

export const PLANK_RAIL_WIDTH = 0.035;
export const PLANK_SEAM_DASH = "0.025 0.155";
export const SHADOW_OFFSET = { x: 0.02, y: 0.045 } as const;
export const POST_RADIUS = 0.065;
export const POST_DISTANCE = ISLAND_RADIUS + 0.1;
export const GUIDE_BAND_WIDTH = 0.56;
export const GRID_DOT_RADIUS = 0.05;
export const ISLAND_OUTLINE_WIDTH = 0.06;
export const OVER_RIM_RADIUS = ISLAND_RADIUS - 0.07;
export const OVER_RIM_WIDTH = 0.07;
export const OVER_RIM_DASH = "0.12 0.07";
export const BLOCKING_OUTLINE_SIDE = 0.12;
export const BLOCKING_CASING_SIDE = 0.03;
export const ROPE_WIDTH = 0.12;
export const ROPE_DASH = "0.15 0.07";
export const PREVIEW_ROPE_WIDTH = 0.12;
export const GHOST_EXTRA_WIDTH = 0.08;
export const ROPE_CASING_EXTRA = 0.07;
export const REMOVAL_EXTRA_WIDTH = 0.04;
export const UNFOCUSED_ROPE_OPACITY = 0.35;
export const HOVER_GHOST_OPACITY = 0.6;
export const SELECTION_RING_RADIUS = ISLAND_RADIUS + 0.1;
export const TARGET_RING_RADIUS = ISLAND_RADIUS + 0.16;
export const TARGET_RING_WIDTH = 0.09;
export const FOCUS_RING_RADIUS = ISLAND_RADIUS + 0.17;
export const FOCUS_RING_WIDTH = 0.05;
export const BLOCKED_ATTEMPT_OPACITY = 0.5;

export const CLUE_FONT_SIZE = 0.55;
/**
 * 数字を島の中心にそろえる、文字の大きさに対する基線の下げ幅。iOS の Safari は小さな文字の
 * dominant-baseline="central" を上へずらして描くので使わず、数字の高さ（約 0.72em）の半分だけ基線を下げる。
 */
export const CLUE_BASELINE_OFFSET = 0.36;
export const FIGURE_WAVE_UNIT = 1 / 40;
