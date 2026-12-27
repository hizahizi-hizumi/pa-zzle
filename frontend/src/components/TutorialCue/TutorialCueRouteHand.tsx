import { type ComponentProps, useLayoutEffect, useRef } from "react";

import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

/** 始まりの物から見た、通る所。印の置き場所の幅と高さを1とする。 */
export type TutorialCueRoutePoint = { x: number; y: number };

const FADE_MS = 200;
const PRESS_MS = 350;
const MOVE_MS = 380;
const PAUSE_MS = 500;

/** 動きを減らす設定では滑らせずに、通る所へ1つずつ置き直す。 */
const REDUCED_MOTION_STOP_MS = 800;

function getTransform({ x, y }: TutorialCueRoutePoint): string {
  return `translate(${x * 100}cqw, ${y * 100}cqh)`;
}

function getRouteAnimation(route: readonly TutorialCueRoutePoint[]): {
  keyframes: Keyframe[];
  durationMs: number;
} {
  const transforms = route.map(getTransform);
  const [start = "none", end = start] = [transforms[0], transforms.at(-1)];
  const pressedAt = FADE_MS + PRESS_MS;
  const arrivedAt = pressedAt + (transforms.length - 1) * MOVE_MS;
  const durationMs = arrivedAt + PRESS_MS + FADE_MS + PAUSE_MS;
  return {
    durationMs,
    keyframes: [
      { opacity: 0, transform: start, offset: 0 },
      { opacity: 1, transform: start, offset: FADE_MS / durationMs },
      ...transforms.map((transform, index) => ({
        opacity: 1,
        transform,
        easing: MOTION_EASING.standard,
        offset: (pressedAt + index * MOVE_MS) / durationMs,
      })),
      {
        opacity: 1,
        transform: end,
        offset: (arrivedAt + PRESS_MS) / durationMs,
      },
      {
        opacity: 0,
        transform: end,
        offset: (arrivedAt + PRESS_MS + FADE_MS) / durationMs,
      },
      { opacity: 0, transform: end, offset: 1 },
    ],
  };
}

function getReducedRouteAnimation(route: readonly TutorialCueRoutePoint[]): {
  keyframes: Keyframe[];
  durationMs: number;
} {
  return {
    durationMs: route.length * REDUCED_MOTION_STOP_MS,
    keyframes: [...route, ...route.slice(-1)].map((point, index) => ({
      transform: getTransform(point),
      easing: "step-end",
      offset: index / route.length,
    })),
  };
}

type TutorialCueRouteHandProps = Omit<ComponentProps<"span">, "ref"> & {
  route: readonly TutorialCueRoutePoint[];
};

export function TutorialCueRouteHand({
  route,
  ...spanProps
}: TutorialCueRouteHandProps) {
  const handRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const { keyframes, durationMs } = prefersReducedMotion()
      ? getReducedRouteAnimation(route)
      : getRouteAnimation(route);
    const animation = handRef.current?.animate?.(keyframes, {
      duration: durationMs,
      iterations: Number.POSITIVE_INFINITY,
    });
    return () => animation?.cancel();
  }, [route]);

  return <span ref={handRef} {...spanProps} />;
}
