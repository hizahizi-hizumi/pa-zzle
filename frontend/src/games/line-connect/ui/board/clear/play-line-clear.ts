import {
  CLEAR_HEM_MS,
  CLEAR_LINE_MS,
  getClearFinishMs,
  getClearHemStartMs,
  getClearLineStartMs,
} from "@/games/line-connect/ui/board/clear/clear-timeline";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

const CELL_FILL_MS = 200;
const HEM_STITCH_MS = 120;
const TERMINAL_SETTLE_MS = 300;
const CLEAR_HOLD_MS = 800;
// 動きを減らす設定でも、仕上がった布を見渡す時間を確保する。
const REDUCED_MOTION_CLEAR_HOLD_MS = 1_600;
/** 解いた所を続けて押した2回目で、始まったばかりの演出を飛ばさない。 */
const SKIP_GUARD_MS = 400;

const appearKeyframes: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

const terminalSettleKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.1)", offset: 0.4 },
  { transform: "scale(1)" },
];

export type LineConnectClearPlayback = {
  cancel: () => void;
  /** 仕上がった姿まで飛ばし、飛ばしたかを返す。その姿を見せる時間は残す。 */
  skip: () => boolean;
};

/** 線ごとに布が濃く仕上がり、縁の目の間を、左上から両回りに右下まで縫い閉じる。閉じたら、ボタンがそろって締まる。 */
export function playLineConnectClear(
  figure: SVGSVGElement | null,
  onFinished: () => void,
): LineConnectClearPlayback {
  let animations: readonly Animation[] = [];

  const cancel = playAnimations({
    animate() {
      function listParts(part: keyof typeof lineConnectFigureParts) {
        return Array.from(
          figure?.querySelectorAll(`[${lineConnectFigureParts[part]}]`) ?? [],
        );
      }
      function getOrder(element: Element): number {
        return Number(element.getAttribute("data-order"));
      }
      function getLine(cell: Element): number {
        return Number(cell.getAttribute(lineConnectFigureParts.clearCell));
      }
      const cells = listParts("clearCell");
      const lineCount = Math.max(0, ...cells.map(getLine)) + 1;
      animations = [
        ...cells.map((cell) =>
          cell.animate?.(appearKeyframes, {
            duration: CELL_FILL_MS,
            delay:
              getClearLineStartMs(getLine(cell)) +
              getOrder(cell) * (CLEAR_LINE_MS - CELL_FILL_MS),
            easing: MOTION_EASING.enter,
            fill: "backwards",
          }),
        ),
        ...listParts("clearHem").map((piece) =>
          piece.animate?.(appearKeyframes, {
            duration: HEM_STITCH_MS,
            delay:
              getClearHemStartMs(lineCount) +
              getOrder(piece) * (CLEAR_HEM_MS - HEM_STITCH_MS),
            easing: MOTION_EASING.enter,
            fill: "backwards",
          }),
        ),
        ...listParts("terminal").map((terminal) =>
          terminal.animate?.(terminalSettleKeyframes, {
            duration: TERMINAL_SETTLE_MS,
            delay: getClearFinishMs(lineCount),
            easing: MOTION_EASING.celebrate,
          }),
        ),
      ].filter((animation) => animation !== undefined);
      return animations;
    },
    completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
    reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
    unanimatedHoldMs: 0,
    onFinished,
  });

  return {
    cancel,
    skip() {
      // 先に終わった部品の時刻は止まっているので、最後まで動く、並びの最後のボタンで測る。
      const playedMs = Number(animations.at(-1)?.currentTime ?? 0);
      if (playedMs < SKIP_GUARD_MS) {
        return false;
      }
      for (const animation of animations) {
        animation.finish();
      }
      return true;
    },
  };
}
