import { MOTION_EASING, playAnimations } from "@/lib/motion";

export const loopClearParts = {
  /** 値は、最後に閉じた所から輪を1周する順番。柵1つ分を 1 とする。 */
  loopOrder: "data-loop-order",
  lushGrass: "data-lush-grass",
  /** 値は、柵が閉じた所からの近さの順番。 */
  sheep: "data-sheep",
} as const;

const WAVE_MS_PER_SECTION = 24;
const WAVE_MIN_MS = 600;
const WAVE_MAX_MS = 1_050;
const HOP_MS = 260;
const GRASS_SPREAD_MS = 420;
const SHEEP_LEAP_MS = 380;
/** 草が広がるのを追って羊が入るまでの間。 */
const SHEEP_DELAY_MS = 140;
/** 1匹目から、最後の羊が入り始めるまで。 */
const FLOCK_ARRIVAL_MS = 320;
const CLEAR_HOLD_MS = 800;
/** 動きが無い分を足す。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 2_000;
/** 解いた所を続けて押した2回目で、始まったばかりの演出を飛ばさない。 */
const SKIP_GUARD_MS = 400;

const hopKeyframes: Keyframe[] = [
  { transform: "translateY(0)", easing: MOTION_EASING.enter },
  {
    transform: "translateY(-0.17px)",
    offset: 0.4,
    easing: MOTION_EASING.exit,
  },
  { transform: "translateY(0.02px)", offset: 0.85 },
  { transform: "translateY(0)" },
];
const grassKeyframes: Keyframe[] = [
  { transform: "scale(0)" },
  { transform: "scale(1)" },
];
const sheepKeyframes: Keyframe[] = [
  { transform: "translate(-0.3px, -0.1px) scale(0.5)", opacity: 0 },
  {
    transform: "translate(-0.12px, -0.34px) scale(1)",
    opacity: 1,
    offset: 0.4,
  },
  { transform: "translate(0, 0.03px) scale(1)", offset: 0.85 },
  { transform: "translate(0, 0) scale(1)" },
];

/** 柵が閉じた所から順に跳ねて、輪を1周し終えるまで。 */
export function getFenceWaveDurationMs(sectionCount: number): number {
  return Math.min(
    WAVE_MAX_MS,
    Math.max(WAVE_MIN_MS, sectionCount * WAVE_MS_PER_SECTION),
  );
}

export type LoopClearPlayback = {
  cancel: () => void;
  /** 完成した姿まで飛ばす。その姿を見せる時間は残す。 */
  skip: () => void;
};

export function playLoopClear(
  figure: SVGSVGElement | null,
  sectionCount: number,
  onFinished: () => void,
): LoopClearPlayback {
  const waveDurationMs = getFenceWaveDurationMs(sectionCount);
  let animations: readonly Animation[] = [];

  function animateParts(
    part: string,
    keyframes: Keyframe[],
    getOptions: (order: number, count: number) => KeyframeAnimationOptions,
  ): Animation[] {
    const elements = [...(figure?.querySelectorAll(`[${part}]`) ?? [])];
    return elements.flatMap(function animatePart(element) {
      const animation = element.animate?.(
        keyframes,
        getOptions(Number(element.getAttribute(part)), elements.length),
      );
      return animation ? [animation] : [];
    });
  }

  const cancel = playAnimations({
    animate() {
      animations = [
        ...animateParts(loopClearParts.loopOrder, hopKeyframes, (order) => ({
          duration: HOP_MS,
          delay: (waveDurationMs - HOP_MS) * (order / sectionCount),
        })),
        ...animateParts(loopClearParts.lushGrass, grassKeyframes, () => ({
          duration: GRASS_SPREAD_MS,
          delay: waveDurationMs,
          easing: MOTION_EASING.enter,
          fill: "backwards",
        })),
        ...animateParts(
          loopClearParts.sheep,
          sheepKeyframes,
          (order, count) => ({
            duration: SHEEP_LEAP_MS,
            delay:
              waveDurationMs +
              SHEEP_DELAY_MS +
              FLOCK_ARRIVAL_MS * (order / count),
            fill: "backwards",
          }),
        ),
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
      // 先に終わった部品の時刻は止まっているので、柵の波が終わった後まで動く、並びの最後の羊で測る。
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
