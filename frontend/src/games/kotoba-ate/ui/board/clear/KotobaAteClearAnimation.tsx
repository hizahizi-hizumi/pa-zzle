import { type ReactNode, useLayoutEffect, useRef } from "react";
import {
  CLEAR_HOP_MS,
  CLEAR_HOP_PEAK_OFFSET,
  CLEAR_HOP_STEP_MS,
  CLEAR_SPELLING_READ_MS,
  CLEAR_SPELLING_START_MS,
  CLEAR_SPELLING_TURN_MS,
} from "@/games/kotoba-ate/ui/board/board-timing";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type KotobaAteClearAnimationProps = {
  active: boolean;
  startDelayMs?: number;
  onComplete: () => void;
  children: ReactNode;
};

const answerFlapSelector = "[data-kotoba-ate-answer] > *";
const spellingSelector = "[data-kotoba-ate-spelling]";

const flapHopKeyframes: Keyframe[] = [
  { transform: "translateY(0)", filter: "brightness(1)" },
  {
    transform: "translateY(-22%)",
    filter: "brightness(1.35)",
    offset: CLEAR_HOP_PEAK_OFFSET,
  },
  { transform: "translateY(0)", filter: "brightness(1)" },
];

const spellingTurnKeyframes: Keyframe[] = [
  { transform: "perspective(20rem) rotateX(-90deg)", opacity: 0 },
  { transform: "perspective(20rem) rotateX(-90deg)", opacity: 1, offset: 0.01 },
  { transform: "perspective(20rem) rotateX(12deg)", offset: 0.75 },
  { transform: "perspective(20rem) rotateX(0deg)", opacity: 1 },
];

export function KotobaAteClearAnimation({
  active,
  startDelayMs = 0,
  onComplete,
  children,
}: KotobaAteClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 決定が画面の外の処理から届いても、描く前に始めて、開示より先に答えの表記を見せない。
  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const container = containerRef.current;
        const flaps =
          container?.querySelectorAll<HTMLElement>(answerFlapSelector) ?? [];
        const spelling =
          container?.querySelector<HTMLElement>(spellingSelector);
        return [
          ...Array.from(flaps, (flap, index) =>
            flap.animate?.(flapHopKeyframes, {
              duration: CLEAR_HOP_MS,
              delay: startDelayMs + index * CLEAR_HOP_STEP_MS,
              easing: MOTION_EASING.standard,
            }),
          ),
          spelling?.animate?.(spellingTurnKeyframes, {
            duration: CLEAR_SPELLING_TURN_MS,
            delay: startDelayMs + CLEAR_SPELLING_START_MS,
            easing: MOTION_EASING.exit,
            fill: "backwards",
          }),
        ].filter((animation) => animation !== undefined);
      },
      completion: { type: "after-animations", holdMs: CLEAR_SPELLING_READ_MS },
      reducedMotionHoldMs: CLEAR_SPELLING_READ_MS,
      unanimatedHoldMs: CLEAR_SPELLING_READ_MS,
      onFinished: onComplete,
    });
  }, [active, startDelayMs, onComplete]);

  return <div ref={containerRef}>{children}</div>;
}
