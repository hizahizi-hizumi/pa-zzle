import { type ReactNode, useLayoutEffect, useRef } from "react";

import {
  DUSK_DURATION_MS,
  EMBER_DURATION_MS,
  getClearFinishOffsetMs,
  LIGHT_DURATION_MS,
  LIGHT_PEAK_OFFSET,
} from "@/games/tents/ui/board/clear/clear-timing";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type TentsClearAnimationProps = {
  active: boolean;
  stepCount: number;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_HOLD_MS = 400;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

// 動きは終わった後に残さない。最後の姿は、完成した盤面（`data-completed`）の見た目と同じにする。
const duskKeyframes: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

/** 灯りがともってから、木との組の線を出す。 */
const lightKeyframesByPart = {
  lantern: [
    { opacity: 0 },
    { opacity: 1, offset: LIGHT_PEAK_OFFSET },
    { opacity: 1 },
  ],
  glow: [
    { opacity: 0, transform: "scale(0.3)" },
    { opacity: 1, transform: "scale(1.15)", offset: LIGHT_PEAK_OFFSET },
    { opacity: 1, transform: "scale(1)" },
  ],
  pair: [
    { opacity: 0 },
    { opacity: 0, offset: LIGHT_PEAK_OFFSET },
    { opacity: 1 },
  ],
} as const satisfies Record<string, Keyframe[]>;

const emberKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.3)", offset: 0.35 },
  { transform: "scale(1)" },
];

function listParts(container: HTMLElement, part: string): Element[] {
  return Array.from(container.querySelectorAll(`[data-clear-part="${part}"]`));
}

function animateParts(container: HTMLElement, stepCount: number): Animation[] {
  function animate(
    element: Element,
    keyframes: readonly Keyframe[],
    timing: KeyframeAnimationOptions,
  ): Animation[] {
    const animation = element.animate?.([...keyframes], {
      easing: MOTION_EASING.celebrate,
      ...timing,
    });
    return animation ? [animation] : [];
  }

  return [
    ...listParts(container, "dusk").flatMap((element) =>
      animate(element, duskKeyframes, {
        duration: DUSK_DURATION_MS,
        fill: "backwards",
      }),
    ),
    ...Object.entries(lightKeyframesByPart).flatMap(([part, keyframes]) =>
      listParts(container, part).flatMap((element) =>
        animate(element, keyframes, {
          duration: LIGHT_DURATION_MS,
          delay: Number(element.getAttribute("data-clear-delay")),
          fill: "backwards",
        }),
      ),
    ),
    ...listParts(container, "glow").flatMap((element) =>
      animate(element, emberKeyframes, {
        duration: EMBER_DURATION_MS,
        delay: getClearFinishOffsetMs(stepCount),
      }),
    ),
  ];
}

/** 日が暮れ、テントに上の行から段ごとに灯りがともって木との組の線が出て、最後にそろって明るくなる。 */
export function TentsClearAnimation({
  active,
  stepCount,
  onComplete,
  children,
}: TentsClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 完成した姿を一瞬見せてから始まりの姿へ戻らないよう、描く前に動きを当てる。
  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    const container = containerRef.current;
    return playAnimations({
      animate() {
        return container ? animateParts(container, stepCount) : [];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, stepCount, onComplete]);

  return (
    <div ref={containerRef} className="size-full">
      {children}
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };
