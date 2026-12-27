import { playAnimations } from "@/lib/motion";

export const loopClearParts = {
  enclosure: "data-loop-enclosure",
  /** 塗りの上に描き直す数字。値は、塗りの始まりから数字までの距離の、輪のいちばん遠い点までの距離に対する割合。 */
  clue: "data-loop-clue",
} as const;

const WAVE_MS_PER_LINE = 24;
const WAVE_MIN_MS = 600;
const WAVE_MAX_MS = 1_050;
const CLUE_FADE_MS = 120;
const CLEAR_HOLD_MS = 800;
/** 動きが無い分を足す。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 2_000;
/** 解いた所を続けて押した2回目で、始まったばかりの演出を飛ばさない。 */
const SKIP_GUARD_MS = 400;

const enclosureKeyframes: Keyframe[] = [
  { transform: "scale(0)" },
  { transform: "scale(1)" },
];
const clueKeyframes: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

/** 輪が閉じた所から塗りが広がり、いちばん遠い所に着くまで。 */
export function getLoopWaveDurationMs(lineCount: number): number {
  return Math.min(
    WAVE_MAX_MS,
    Math.max(WAVE_MIN_MS, lineCount * WAVE_MS_PER_LINE),
  );
}

export type LoopClearPlayback = {
  cancel: () => void;
  /** 完成した姿まで飛ばす。その姿を見せる時間は残す。 */
  skip: () => void;
};

export function playLoopClear(
  figure: SVGSVGElement | null,
  lineCount: number,
  onFinished: () => void,
): LoopClearPlayback {
  const waveDurationMs = getLoopWaveDurationMs(lineCount);
  let animations: readonly Animation[] = [];

  function animateParts(
    part: string,
    keyframes: Keyframe[],
    getOptions: (value: number) => KeyframeAnimationOptions,
  ): Animation[] {
    const elements = [...(figure?.querySelectorAll(`[${part}]`) ?? [])];
    return elements.flatMap(function animatePart(element) {
      const animation = element.animate?.(
        keyframes,
        getOptions(Number(element.getAttribute(part))),
      );
      return animation ? [animation] : [];
    });
  }

  const cancel = playAnimations({
    animate() {
      animations = [
        ...animateParts(
          loopClearParts.clue,
          clueKeyframes,
          (distanceRatio) => ({
            duration: CLUE_FADE_MS,
            delay: waveDurationMs * distanceRatio,
            fill: "backwards",
          }),
        ),
        ...animateParts(loopClearParts.enclosure, enclosureKeyframes, () => ({
          duration: waveDurationMs,
        })),
      ];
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
      // 先に終わった部品の時刻は止まっているので、塗りが広がり終わるまで動く、並びの最後の面で測る。
      const playedMs = Number(animations.at(-1)?.currentTime ?? 0);
      if (playedMs < SKIP_GUARD_MS) {
        return;
      }
      for (const animation of animations) {
        animation.finish();
      }
    },
  };
}
