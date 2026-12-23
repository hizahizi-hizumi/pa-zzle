import {
  CLEAR_LINE_MS,
  getClearFinishMs,
  getClearLineStartMs,
} from "@/games/line-connect/ui/board/clear/clear-timeline";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

const CELL_FILL_MS = 200;
const TERMINAL_POP_MS = 380;
const CLEAR_HOLD_MS = 700;
// 動きを減らす設定でも、刺し上がった布を見渡す時間を確保する。
const REDUCED_MOTION_CLEAR_HOLD_MS = 1_600;

const traceKeyframes: Keyframe[] = [
  { strokeDashoffset: 0, opacity: 0.45 },
  { strokeDashoffset: -1, opacity: 0.45 },
];

const terminalPopKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.2)", offset: 0.4 },
  { transform: "scale(1)" },
];

/** 糸の上を光が走った所から布が糸の色に埋まり、全部埋まったらボタンがそろって弾む。 */
export function playLineConnectClear(
  figure: SVGSVGElement | null,
  onFinished: () => void,
): () => void {
  return playAnimations({
    animate() {
      function listParts(part: keyof typeof lineConnectFigureParts) {
        return Array.from(
          figure?.querySelectorAll(`[${lineConnectFigureParts[part]}]`) ?? [],
        );
      }
      const traces = listParts("clearTrace");
      return [
        ...listParts("clearCell").map(function fillCell(cell) {
          const line = Number(
            cell.getAttribute(lineConnectFigureParts.clearCell),
          );
          const order = Number(cell.getAttribute("data-order"));
          return cell.animate?.([{ opacity: 0 }, { opacity: 1 }], {
            duration: CELL_FILL_MS,
            delay:
              getClearLineStartMs(line) +
              order * (CLEAR_LINE_MS - CELL_FILL_MS),
            easing: MOTION_EASING.enter,
            fill: "backwards",
          });
        }),
        ...traces.map((trace, line) =>
          trace.animate?.(traceKeyframes, {
            duration: CLEAR_LINE_MS,
            delay: getClearLineStartMs(line),
            easing: "linear",
          }),
        ),
        ...listParts("terminal").map((terminal) =>
          terminal.animate?.(terminalPopKeyframes, {
            duration: TERMINAL_POP_MS,
            delay: getClearFinishMs(traces.length),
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
