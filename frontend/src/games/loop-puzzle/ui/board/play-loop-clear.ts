import { MOTION_EASING, playAnimations } from "@/lib/motion";

export const loopClearParts = {
  litString: "data-lit-string",
  light: "data-light",
  cloth: "data-cloth",
} as const;

/** ひもを1周する道の長さを 1 としたときの、走る光の長さ。 */
export const LIGHT_LENGTH = 0.06;
/** 道の長さの測り方の誤差で、1周の終わりが欠けて見えないよう、少し長くする。 */
export const LIT_STRING_LENGTH = 1.05;

const LIGHT_MS_PER_LINE = 28;
const LIGHT_MIN_MS = 700;
const LIGHT_MAX_MS = 1_300;
const CLOTH_SPREAD_MS = 480;
const CLEAR_HOLD_MS = 900;
/** 光と布の動きが無い分を足す。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 2_000;
/** 解いた辺を続けて押した2回目で、始まったばかりの演出を飛ばさない。 */
const SKIP_GUARD_MS = 400;

const litStringKeyframes: Keyframe[] = [
  { strokeDashoffset: LIT_STRING_LENGTH },
  { strokeDashoffset: 0 },
];
const lightKeyframes: Keyframe[] = [
  { strokeDashoffset: LIGHT_LENGTH, opacity: 1 },
  { strokeDashoffset: LIGHT_LENGTH - 1, opacity: 1 },
];
const clothKeyframes: Keyframe[] = [
  { transform: "scale(0)" },
  { transform: "scale(1)" },
];

export function getLightDurationMs(lineCount: number): number {
  return Math.min(
    LIGHT_MAX_MS,
    Math.max(LIGHT_MIN_MS, lineCount * LIGHT_MS_PER_LINE),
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
  const lightDurationMs = getLightDurationMs(lineCount);
  let animations: readonly Animation[] = [];

  function animatePart(
    part: string,
    keyframes: Keyframe[],
    options: KeyframeAnimationOptions,
  ): Animation[] {
    const animation = figure
      ?.querySelector(`[${part}]`)
      ?.animate?.(keyframes, options);
    return animation ? [animation] : [];
  }

  const cancel = playAnimations({
    animate() {
      animations = [
        ...animatePart(loopClearParts.litString, litStringKeyframes, {
          duration: lightDurationMs,
          easing: "linear",
          fill: "backwards",
        }),
        ...animatePart(loopClearParts.light, lightKeyframes, {
          duration: lightDurationMs,
          easing: "linear",
        }),
        ...animatePart(loopClearParts.cloth, clothKeyframes, {
          duration: CLOTH_SPREAD_MS,
          delay: lightDurationMs,
          easing: MOTION_EASING.celebrate,
          fill: "backwards",
        }),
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
      const playedMs = Number(animations[0]?.currentTime ?? 0);
      if (playedMs < SKIP_GUARD_MS) {
        return;
      }
      for (const animation of animations) {
        animation.finish();
      }
      // 試作の世界が CSS で遅らせて出す部品も、最後の姿まで進める。走り続ける列車には終わりが無い。
      for (const element of figure?.querySelectorAll?.(
        ".prototype-rise, .prototype-pop, .prototype-fade, .prototype-lift, .prototype-tint",
      ) ?? []) {
        for (const animation of element.getAnimations?.() ?? []) {
          animation.finish();
        }
      }
    },
  };
}
