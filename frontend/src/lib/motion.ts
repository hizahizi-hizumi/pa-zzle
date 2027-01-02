export const MOTION_DURATION_MS = {
  fast: 100,
  normal: 150,
  slow: 200,
} as const;

export const MOTION_EASING = {
  standard: "cubic-bezier(0.4, 0, 0.2, 1)",
  enter: "cubic-bezier(0, 0, 0.2, 1)",
  exit: "cubic-bezier(0.4, 0, 1, 1)",
  celebrate: "cubic-bezier(0.2, 0.8, 0.2, 1)",
} as const;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.(REDUCED_MOTION_QUERY).matches ?? false;
}

export function subscribePrefersReducedMotion(
  onChange: () => void,
): () => void {
  const query = window.matchMedia?.(REDUCED_MOTION_QUERY);
  if (typeof query?.addEventListener !== "function") {
    return function unsubscribeNothing() {};
  }
  query.addEventListener("change", onChange);
  return function unsubscribe() {
    query.removeEventListener("change", onChange);
  };
}

export function waitForAnimations(
  animations: readonly Animation[],
  onFinished: () => void,
): () => void {
  let waiting = true;
  Promise.all(animations.map((animation) => animation.finished)).then(
    function notifyFinished() {
      if (waiting) {
        waiting = false;
        onFinished();
      }
    },
    function ignoreCancelled() {
      waiting = false;
    },
  );

  return function stopWaiting() {
    waiting = false;
  };
}

export type AnimationCompletion =
  | { type: "after-animations"; holdMs: number }
  | { type: "after-duration"; durationMs: number };

type PlayAnimationsOptions = {
  animate: () => readonly Animation[];
  completion: AnimationCompletion;
  reducedMotionHoldMs: number;
  unanimatedHoldMs: number;
  onFinished: () => void;
};

function finishAfter(delayMs: number, onFinished: () => void): () => void {
  if (delayMs <= 0) {
    onFinished();
    return function cancelNothing() {};
  }

  const timer = window.setTimeout(onFinished, delayMs);
  return function cancelTimer() {
    window.clearTimeout(timer);
  };
}

export function playAnimations({
  animate,
  completion,
  reducedMotionHoldMs,
  unanimatedHoldMs,
  onFinished,
}: PlayAnimationsOptions): () => void {
  if (prefersReducedMotion()) {
    return finishAfter(reducedMotionHoldMs, onFinished);
  }

  const animations = animate();
  if (animations.length === 0) {
    return finishAfter(unanimatedHoldMs, onFinished);
  }

  let cancelFinish: () => void = function cancelNothing() {};
  let stopWaiting: () => void = function stopNothing() {};
  if (completion.type === "after-duration") {
    cancelFinish = finishAfter(completion.durationMs, onFinished);
  } else {
    stopWaiting = waitForAnimations(animations, function hold() {
      cancelFinish = finishAfter(completion.holdMs, onFinished);
    });
  }

  return function cancel() {
    stopWaiting();
    cancelFinish();
    for (const animation of animations) {
      animation.cancel();
    }
  };
}

export type RejectionShakeTiming = {
  durationMs: number;
  easing: string;
  delayMs?: number;
};

export function playRejectionShake(
  element: Element | null | undefined,
  keyframes: Keyframe[],
  { durationMs, easing, delayMs }: RejectionShakeTiming,
): Animation | null {
  if (typeof element?.animate !== "function" || prefersReducedMotion()) {
    return null;
  }

  return element.animate(keyframes, {
    duration: durationMs,
    easing,
    ...(delayMs === undefined ? {} : { delay: delayMs }),
  });
}

/** 画面の 1px が、`element` を動かす CSS の長さでいくつかを返す。SVG の図形の CSS の長さは、図の座標で読まれる。 */
export function measureSvgUnitsPerScreenPx(
  element: Element | null | undefined,
): number {
  // 図形そのものの拡大や回転は `translate` に掛からないので、親の座標で測る。
  const parent = element?.parentElement as Partial<SVGGraphicsElement> | null;
  if (typeof parent?.getScreenCTM !== "function") {
    return 1;
  }
  const matrix = parent.getScreenCTM();
  const screenPxPerUnit = matrix === null ? 0 : Math.hypot(matrix.a, matrix.b);
  return screenPxPerUnit === 0 ? 0 : 1 / screenPxPerUnit;
}

/** 通らない操作で、物が寄ってから元の所に落ち着くまで。 */
export const REFUSAL_NUDGE_MS = 360;
const NUDGE_PEAK_OFFSET = 0.2;
/** 通らない操作で、物がいちばん寄るまで。当たった音を合わせるときに使う。 */
export const REFUSAL_NUDGE_PEAK_MS = REFUSAL_NUDGE_MS * NUDGE_PEAK_OFFSET;
const NUDGE_DISTANCE_PX = 5;
const NUDGE_SETTLE_EASING = "cubic-bezier(0.4, 0, 0.25, 1)";

type RefusalNudgeOptions = {
  /** 寄る向き（長さ 1）。進もうとした向きを渡す。 */
  toward: { x: number; y: number };
  /** SVG の図形には `measureSvgUnitsPerScreenPx` の値を渡し、寄る幅を画面の px でそろえる。 */
  unitsPerScreenPx?: number;
};

/** 通らなかったことを、物が1回だけ寄って元の所へ静かに戻る動きで返す。 */
export function playRefusalNudge(
  element: Element | null | undefined,
  { toward, unitsPerScreenPx = 1 }: RefusalNudgeOptions,
): Animation | null {
  if (typeof element?.animate !== "function" || prefersReducedMotion()) {
    return null;
  }

  const distance = NUDGE_DISTANCE_PX * unitsPerScreenPx;
  // 傾きや大きさを決めている `transform` を打ち消さないよう、`translate` で動かす。
  return element.animate(
    [
      { translate: "0px 0px", easing: MOTION_EASING.enter },
      {
        offset: NUDGE_PEAK_OFFSET,
        translate: `${toward.x * distance}px ${toward.y * distance}px`,
        easing: NUDGE_SETTLE_EASING,
      },
      { translate: "0px 0px" },
    ],
    { duration: REFUSAL_NUDGE_MS },
  );
}
