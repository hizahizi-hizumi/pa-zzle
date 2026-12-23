import { type ReactNode, useLayoutEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type TentsClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const DUSK_DURATION_MS = 420;
const FIRST_LIGHT_OFFSET_MS = 300;
/** 20張り前後の盤面でも、灯りがともり切るまでを2秒ほどに収める。 */
const LIGHT_INTERVAL_MS = 90;
const LIGHT_DURATION_MS = 420;
const CLEAR_HOLD_MS = 700;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

// 動きは終わった後に残さない。最後の姿は、完成した盤面（`data-completed`）の見た目と同じにする。
const keyframesByPart = {
  dusk: [{ opacity: 0 }, { opacity: 1 }],
  tent: [
    { transform: "scale(1)" },
    { transform: "scale(1.16)", offset: 0.4 },
    { transform: "scale(1)" },
  ],
  lantern: [{ opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 1 }],
  pair: [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }],
} as const satisfies Record<string, Keyframe[]>;

function getLightOffsetMs(step: number): number {
  return FIRST_LIGHT_OFFSET_MS + step * LIGHT_INTERVAL_MS;
}

function animatePart(
  container: HTMLElement,
  part: keyof typeof keyframesByPart,
): Animation[] {
  return Array.from(
    container.querySelectorAll(`[data-clear-part="${part}"]`),
  ).flatMap(function animateElement(element) {
    return (
      element.animate?.([...keyframesByPart[part]], {
        duration: part === "dusk" ? DUSK_DURATION_MS : LIGHT_DURATION_MS,
        delay:
          part === "dusk"
            ? 0
            : getLightOffsetMs(Number(element.getAttribute("data-clear-step"))),
        easing: MOTION_EASING.celebrate,
        fill: "backwards",
      }) ?? []
    );
  });
}

/** 日が暮れて、テントの灯りと木との組の線が上の行から順に出る。 */
export function TentsClearAnimation({
  active,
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
        return container
          ? [
              ...animatePart(container, "dusk"),
              ...animatePart(container, "tent"),
              ...animatePart(container, "lantern"),
              ...animatePart(container, "pair"),
            ]
          : [];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return (
    <div ref={containerRef} className="size-full">
      {children}
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };
