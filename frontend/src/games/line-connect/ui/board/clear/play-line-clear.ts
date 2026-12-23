import { lineConnectFigureParts } from "@/games/line-connect/ui/board/LineConnectFigure";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

const LINE_TRACE_MS = 520;
const LINE_STAGGER_MS = 110;
const TERMINAL_POP_MS = 320;
const CLEAR_HOLD_MS = 600;
// 動きを減らす設定でも、埋まった盤面を見渡す時間を確保する。
const REDUCED_MOTION_CLEAR_HOLD_MS = 1_600;

const traceKeyframes: Keyframe[] = [
  { strokeDashoffset: 1 },
  { strokeDashoffset: 0 },
];

const terminalPopKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.2)", offset: 0.4 },
  { transform: "scale(1)" },
];

/** 線を番号の順にたどって光らせ、最後に丸をそろって弾ませる。 */
export function playLineConnectClear(
  figure: SVGSVGElement | null,
  onFinished: () => void,
): () => void {
  return playAnimations({
    animate() {
      const traces = Array.from(
        figure?.querySelectorAll(`[${lineConnectFigureParts.clearTrace}]`) ??
          [],
      );
      const terminals = Array.from(
        figure?.querySelectorAll(`[${lineConnectFigureParts.terminal}]`) ?? [],
      );
      const tracesEndMs =
        LINE_TRACE_MS + Math.max(0, traces.length - 1) * LINE_STAGGER_MS;
      return [
        ...traces.map((trace, index) =>
          trace.animate?.(traceKeyframes, {
            duration: LINE_TRACE_MS,
            delay: index * LINE_STAGGER_MS,
            easing: MOTION_EASING.celebrate,
            fill: "backwards",
          }),
        ),
        ...terminals.map((terminal) =>
          terminal.animate?.(terminalPopKeyframes, {
            duration: TERMINAL_POP_MS,
            delay: tracesEndMs,
            easing: MOTION_EASING.celebrate,
          }),
        ),
      ].filter((animation) => animation !== undefined);
    },
    completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
    reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
    unanimatedHoldMs: 0,
    onFinished,
  });
}
