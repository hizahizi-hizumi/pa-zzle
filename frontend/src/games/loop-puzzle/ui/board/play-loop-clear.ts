import {
  animateClearChange,
  CLEAR_CHANGE_MS,
  CLEAR_HOLD_MS,
  CLEAR_LEAD_MS,
  REDUCED_MOTION_CLEAR_HOLD_MS,
} from "@/games/play-motion";
import { playAnimations } from "@/lib/motion";

export const loopClearParts = {
  enclosure: "data-loop-enclosure",
  /** 塗りの上に描き直す数字。値は、塗りの始まりから数字までの距離の、輪のいちばん遠い点までの距離に対する割合。 */
  clue: "data-loop-clue",
  /** 使わなかった点と ×。 */
  leftover: "data-loop-leftover",
} as const;

/**
 * 塗りの縁が進む緩急。`(1 - cos(πt)) / 2` とほぼ同じ曲線で、縁が着く時刻を `getLoopWaveArrivalMs` で逆算できる。
 */
const WAVE_EASING = "cubic-bezier(0.37, 0, 0.63, 1)";
const CLUE_FADE_MS = 160;

const enclosureKeyframes: Keyframe[] = [
  { transform: "scale(0)" },
  { transform: "scale(1)" },
];
const clueKeyframes: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

/** 塗りの縁が、いちばん遠い所までの距離の `distanceRatio` に着く時刻。 */
function getLoopWaveArrivalMs(distanceRatio: number): number {
  return (
    CLEAR_LEAD_MS +
    (CLEAR_CHANGE_MS * Math.acos(1 - 2 * distanceRatio)) / Math.PI
  );
}

export function playLoopClear(
  figure: SVGSVGElement | null,
  onFinished: () => void,
): () => void {
  function listParts(part: string): Element[] {
    return [...(figure?.querySelectorAll(`[${part}]`) ?? [])];
  }

  function animateParts(
    part: string,
    keyframes: Keyframe[],
    getOptions: (value: number) => KeyframeAnimationOptions,
  ): Animation[] {
    return listParts(part).flatMap(function animatePart(element) {
      const animation = element.animate?.(keyframes, {
        ...getOptions(Number(element.getAttribute(part))),
        fill: "backwards",
      });
      return animation ? [animation] : [];
    });
  }

  return playAnimations({
    animate() {
      return [
        ...animateParts(
          loopClearParts.clue,
          clueKeyframes,
          (distanceRatio) => ({
            duration: CLUE_FADE_MS,
            delay: getLoopWaveArrivalMs(distanceRatio),
          }),
        ),
        ...animateParts(loopClearParts.enclosure, enclosureKeyframes, () => ({
          duration: CLEAR_CHANGE_MS,
          delay: CLEAR_LEAD_MS,
          easing: WAVE_EASING,
        })),
        ...listParts(loopClearParts.leftover).flatMap((leftover) =>
          animateClearChange(leftover, { opacity: 1 }, { opacity: 0 }),
        ),
      ];
    },
    completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
    reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
    unanimatedHoldMs: 0,
    onFinished,
  });
}
