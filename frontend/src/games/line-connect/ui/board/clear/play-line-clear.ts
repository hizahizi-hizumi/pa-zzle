import {
  CLEAR_LINE_MS,
  getClearFinishMs,
  getClearLineStartMs,
} from "@/games/line-connect/ui/board/clear/clear-timeline";
import {
  LINE_CONNECT_THREAD_UNIT,
  LINE_CONNECT_TIGHT_THREAD_WIDTH,
} from "@/games/line-connect/ui/board/figure-geometry";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

const TERMINAL_SETTLE_MS = 300;
const CLEAR_HOLD_MS = 800;
// 動きを減らす設定でも、完成した盤面を見渡す時間を確保する。
const REDUCED_MOTION_CLEAR_HOLD_MS = 1_600;
/** 解いた所を続けて押した2回目で、始まったばかりの演出を飛ばさない。 */
const SKIP_GUARD_MS = 400;

/** つながった太さから、完成した太さへ。 */
const solvedThreadKeyframes: Keyframe[] = [
  {
    strokeWidth: `${LINE_CONNECT_TIGHT_THREAD_WIDTH * LINE_CONNECT_THREAD_UNIT}px`,
  },
  {},
];
// `pathLength` を 1 にした線で使う。
const clearTraceKeyframes: Keyframe[] = [
  { strokeDasharray: "1 1", strokeDashoffset: "1" },
  { strokeDasharray: "1 1", strokeDashoffset: "0" },
];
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

/** 線を番号の順に1本ずつ太くしながら白い線で丸から丸までたどり、最後に丸をそろって弾ませる。 */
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
      const threads = listParts("solvedThread");
      function animateLines(parts: readonly Element[], keyframes: Keyframe[]) {
        return parts.map((part, line) =>
          part.animate?.(keyframes, {
            duration: CLEAR_LINE_MS,
            delay: getClearLineStartMs(line),
            easing: MOTION_EASING.standard,
            fill: "backwards",
          }),
        );
      }
      animations = [
        ...animateLines(threads, solvedThreadKeyframes),
        ...animateLines(listParts("clearTrace"), clearTraceKeyframes),
        ...listParts("terminal").map((terminal) =>
          terminal.animate?.(terminalSettleKeyframes, {
            duration: TERMINAL_SETTLE_MS,
            delay: getClearFinishMs(threads.length),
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
      // 先に終わった部品の時刻は止まっているので、最後まで動く、並びの最後の丸で測る。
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
