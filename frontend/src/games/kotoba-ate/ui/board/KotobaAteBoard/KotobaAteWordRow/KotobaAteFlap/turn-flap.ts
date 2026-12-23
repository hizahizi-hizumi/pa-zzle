import { prefersReducedMotion, waitForAnimations } from "@/lib/motion";

type TurningHalves = {
  fallingUpper: HTMLElement | null;
  fallingLower: HTMLElement | null;
  waitingLower: HTMLElement | null;
};

type FlapTurnTiming = { delayMs: number; durationMs: number };

const HALF_FALLEN_OFFSET = 0.5;

const fallingUpperKeyframes: Keyframe[] = [
  { transform: "rotateX(0deg)", filter: "brightness(1)", opacity: 1 },
  {
    transform: "rotateX(-90deg)",
    filter: "brightness(0.5)",
    opacity: 1,
    offset: HALF_FALLEN_OFFSET,
  },
  { transform: "rotateX(-90deg)", opacity: 0, offset: HALF_FALLEN_OFFSET },
  { transform: "rotateX(-90deg)", opacity: 0 },
];

const fallingLowerKeyframes: Keyframe[] = [
  { transform: "rotateX(90deg)", opacity: 0 },
  { transform: "rotateX(90deg)", opacity: 0, offset: HALF_FALLEN_OFFSET },
  {
    transform: "rotateX(90deg)",
    filter: "brightness(0.5)",
    opacity: 1,
    offset: HALF_FALLEN_OFFSET,
  },
  { transform: "rotateX(0deg)", filter: "brightness(1)", opacity: 1 },
];

export function turnFlap(
  { fallingUpper, fallingLower, waitingLower }: TurningHalves,
  { delayMs, durationMs }: FlapTurnTiming,
  onFinished: () => void,
): () => void {
  if (
    prefersReducedMotion() ||
    typeof fallingUpper?.animate !== "function" ||
    !fallingLower ||
    !waitingLower
  ) {
    onFinished();
    return function cancelNothing() {};
  }

  const timing = {
    delay: delayMs,
    duration: durationMs,
    fill: "both",
    easing: "linear",
  } as const satisfies KeyframeAnimationOptions;
  const animations = [
    fallingUpper.animate(fallingUpperKeyframes, timing),
    fallingLower.animate(fallingLowerKeyframes, timing),
  ];
  const stopWaiting = waitForAnimations(animations, onFinished);
  return function cancel() {
    stopWaiting();
    for (const animation of animations) {
      animation.cancel();
    }
  };
}
