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
  openLanes: "data-bridges-open-lanes",
  candidateHint: "data-bridges-candidate-hint",
  pressedEdge: "data-bridges-pressed-edge",
} as const;

/** 線の太さは画面の px でそろえるので、円の半径は線の太さの半分だけ内へ寄せる。 */
export const ISLAND_OUTLINE_INSET_PX = 0.65;

/**
 * 選んだ島と架けられる先を示す線の寸法。スマートフォンの画面の1pxを1とし、広い画面ではマスと一緒に太くする。
 */
export const GUIDE_LINE_PX = {
  rope: 2.4,
  ropeDash: [6, 5],
  strong: 3.3,
  casingSide: 2,
} as const;
/** 選んだ島の輪を、押している指と緑の島の地の外へ出す。 */
export const SELECTED_RING_OFFSET_PX = 0.9;

export const GRID_DOT_RADIUS = 0.045;
export const OVER_RIM_RADIUS = ISLAND_RADIUS - 0.07;
export const OVER_RIM_WIDTH = 0.06;
export const OVER_RIM_DASH = "0.12 0.07";
export const BLOCKING_OUTLINE_SIDE = 0.12;
export const BLOCKING_CASING_SIDE = 0.03;
export const GHOST_EXTRA_WIDTH = 0.08;
export const REMOVAL_EXTRA_WIDTH = 0.04;
export const UNFOCUSED_ROPE_OPACITY = 0.6;
export const HOVER_GHOST_OPACITY = 0.6;
export const TARGET_RING_RADIUS = ISLAND_RADIUS + 0.16;
export const FOCUS_RING_RADIUS = ISLAND_RADIUS + 0.17;
export const BLOCKED_ATTEMPT_OPACITY = 0.5;

export const CLUE_FONT_SIZE = 0.55;
/** SVG の文字基線のブラウザ間差を避け、数字を島の中央へ寄せる。 */
export const CLUE_BASELINE_OFFSET = 0.355;
