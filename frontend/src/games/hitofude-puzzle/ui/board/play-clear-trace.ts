import { hitofudePuzzleFigureParts } from "@/games/hitofude-puzzle/ui/board/HitofudePuzzleFigure";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

const CLEAR_TRACE_MS_PER_CELL = 28;
const CLEAR_TRACE_MIN_MS = 640;
const CLEAR_TRACE_MAX_MS = 1_400;
const END_MARK_POP_MS = 360;
const endMarkPopKeyframes: Keyframe[] = [
  { transform: "scale(0)" },
  { transform: "scale(1.5)", offset: 0.6 },
  { transform: "scale(1)" },
];
/**
 * なぞり終えた道を、結果へ進める前に見せておく時間。完成した道の形がこのゲームの報酬なので、
 * 道全体を見渡せる間を置く。
 * 終点の印を置いたときの音（`assets/sounds/cleared-end.flac`）は、印を置いてからこの間に鳴り終える長さで作っているので、変えるなら作り直す。
 */
const CLEAR_TRACE_HOLD_MS = 1_000;
/**
 * 動きを減らす設定で、完成した道を結果へ進める前に見せておく時間。光でなぞる時間が無い分を足し、
 * 動かす設定でなぞり始めてから結果へ進むまでと同じくらい、完成した道を見られるようにする。
 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 2_000;

const clearTraceKeyframes: Keyframe[] = [
  { strokeDashoffset: 1 },
  { strokeDashoffset: 0 },
];

export function getClearTraceDurationMs(cellCount: number): number {
  return Math.min(
    CLEAR_TRACE_MAX_MS,
    Math.max(CLEAR_TRACE_MIN_MS, cellCount * CLEAR_TRACE_MS_PER_CELL),
  );
}

export function playClearTrace(
  figure: SVGSVGElement | null,
  cellCount: number,
  onFinished: () => void,
): () => void {
  return playAnimations({
    animate() {
      const traceDurationMs = getClearTraceDurationMs(cellCount);
      const trace = figure
        ?.querySelector(`[${hitofudePuzzleFigureParts.clearTrace}]`)
        ?.animate?.(clearTraceKeyframes, {
          duration: traceDurationMs,
          easing: MOTION_EASING.celebrate,
          fill: "backwards",
        });
      const endMark = figure
        ?.querySelector(`[${hitofudePuzzleFigureParts.endMark}]`)
        ?.animate?.(endMarkPopKeyframes, {
          duration: END_MARK_POP_MS,
          delay: traceDurationMs,
          easing: MOTION_EASING.celebrate,
          fill: "backwards",
        });
      return [trace, endMark].filter((animation) => animation !== undefined);
    },
    completion: { type: "after-animations", holdMs: CLEAR_TRACE_HOLD_MS },
    reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
    unanimatedHoldMs: 0,
    onFinished,
  });
}
