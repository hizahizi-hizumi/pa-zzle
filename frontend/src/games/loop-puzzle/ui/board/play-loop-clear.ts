import { MOTION_EASING, playAnimations } from "@/lib/motion";

export const loopClearParts = {
  /** 太さを少しずつ変えて重ねた輪の線。値は、細い方からの順番。 */
  swell: "data-loop-swell",
  enclosure: "data-loop-enclosure",
} as const;

/** 点の間隔を 1 とした、太くなっていく先で、細い線から太い線へ移る長さ。 */
const SWELL_TAPER_LENGTH = 1.6;

const WAVE_MS_PER_LINE = 24;
const WAVE_MIN_MS = 600;
const WAVE_MAX_MS = 1_050;
const ENCLOSURE_SPREAD_MS = 420;
const CLEAR_HOLD_MS = 800;
/** 動きが無い分を足す。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 2_000;
/** 解いた所を続けて押した2回目で、始まったばかりの演出を飛ばさない。 */
const SKIP_GUARD_MS = 400;

// `pathLength` を 1 にした閉じた線の、始まりの所から両側へ破線を伸ばす。動きの後に破線の指定を残すと、出会った所に隙間が出ることがある。
const swellKeyframes: Keyframe[] = [
  { strokeDasharray: "0 1", strokeDashoffset: "0", opacity: 0 },
  { opacity: 1, offset: 0.05 },
  { strokeDasharray: "1 0", strokeDashoffset: "0.5", opacity: 1 },
];
const enclosureKeyframes: Keyframe[] = [
  { transform: "scale(0)" },
  { transform: "scale(1)" },
];

/** 輪が閉じた所から両側へ線が太くなり、反対側で出会うまで。 */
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
    getOptions: (order: number, partCount: number) => KeyframeAnimationOptions,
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

  function getSwellOptions(
    order: number,
    layerCount: number,
  ): KeyframeAnimationOptions {
    const taperMs = waveDurationMs * (SWELL_TAPER_LENGTH / (lineCount / 2));
    return {
      duration: waveDurationMs - taperMs,
      delay: taperMs * (order / Math.max(layerCount - 1, 1)),
      fill: "backwards",
    };
  }

  const cancel = playAnimations({
    animate() {
      animations = [
        ...animateParts(loopClearParts.swell, swellKeyframes, getSwellOptions),
        ...animateParts(loopClearParts.enclosure, enclosureKeyframes, () => ({
          duration: ENCLOSURE_SPREAD_MS,
          delay: waveDurationMs,
          easing: MOTION_EASING.enter,
          fill: "backwards",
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
      // 先に終わった部品の時刻は止まっているので、線の波が終わった後まで動く、並びの最後の面で測る。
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
