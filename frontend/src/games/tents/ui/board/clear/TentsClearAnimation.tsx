import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from "react";

import {
  FINISH_DURATION_MS,
  getClearFinishOffsetMs,
  PAIR_DURATION_MS,
  PAIR_PEAK_OFFSET,
} from "@/games/tents/ui/board/clear/clear-timing";
import {
  MOTION_EASING,
  playAnimations,
  prefersReducedMotion,
} from "@/lib/motion";

type TentsClearAnimationProps = {
  active: boolean;
  tentCount: number;
  /** 渡すと、盤面を押すかキーで、演出を最後の姿まで飛ばせる。飛ばしたときに、残りの音を止めるために呼ぶ。 */
  onSkip?: () => void;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_HOLD_MS = 400;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;
/** 最後のテントを続けて押した分を、演出を飛ばす操作として受けない間。 */
const SKIP_GUARD_MS = 400;
const skipKeys: ReadonlySet<string> = new Set(["Enter", " "]);

const pairKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.18)", offset: PAIR_PEAK_OFFSET },
  { transform: "scale(1)" },
];

/** 組の面が、木とテントの下に広がる。 */
const pairPanelKeyframes: Keyframe[] = [
  { opacity: 0, transform: "scale(0.6)" },
  { opacity: 1, transform: "scale(1)" },
];

const finishKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.12)", offset: 0.35 },
  { transform: "scale(1)" },
];

/** 飛ばさなかったときに、演出が始まってから完了を知らせるまでの時間。 */
function getClearDurationMs(tentCount: number): number {
  return prefersReducedMotion()
    ? CLEAR_REDUCED_MOTION_HOLD_MS
    : getClearFinishOffsetMs(tentCount) + FINISH_DURATION_MS + CLEAR_HOLD_MS;
}

function animatePairs(container: HTMLElement, tentCount: number): Animation[] {
  const easing = MOTION_EASING.celebrate;
  const panels = Array.from(
    container.querySelectorAll<HTMLElement>("[data-pair-delay]"),
  ).flatMap(
    (element) =>
      element.animate?.(pairPanelKeyframes, {
        duration: PAIR_DURATION_MS * PAIR_PEAK_OFFSET,
        delay: Number(element.dataset.pairDelay),
        easing: MOTION_EASING.enter,
        fill: "backwards",
      }) ?? [],
  );
  const icons = Array.from(
    container.querySelectorAll<HTMLElement>("[data-clear-delay]"),
  ).flatMap((element) =>
    [
      element.animate?.(pairKeyframes, {
        duration: PAIR_DURATION_MS,
        delay: Number(element.dataset.clearDelay),
        easing,
      }),
      element.animate?.(finishKeyframes, {
        duration: FINISH_DURATION_MS,
        delay: getClearFinishOffsetMs(tentCount),
        easing,
      }),
    ].filter((animation) => animation !== undefined),
  );
  return [...panels, ...icons];
}

type ClearRunProps = Pick<
  TentsClearAnimationProps,
  "tentCount" | "onSkip" | "onComplete"
> & {
  containerRef: RefObject<HTMLDivElement | null>;
};

/** 演出が流れている間だけ置く。 */
function ClearRun({
  containerRef,
  tentCount,
  onSkip,
  onComplete,
}: ClearRunProps) {
  const pressedOnButtonRef = useRef(false);
  /** 飛ばした後に描き直しても、演出を始めから流し直さない。 */
  const skippedRef = useRef(false);
  const startedAtRef = useRef(0);
  const stopPlayingRef = useRef<() => void>(() => {});
  const finishTimerRef = useRef<number>(undefined);

  useLayoutEffect(() => {
    if (skippedRef.current) {
      return;
    }
    startedAtRef.current = performance.now();
    const stopPlaying = playAnimations({
      animate() {
        const container = containerRef.current;
        return container ? animatePairs(container, tentCount) : [];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
    stopPlayingRef.current = stopPlaying;
    return stopPlaying;
  }, [containerRef, tentCount, onComplete]);

  useEffect(() => () => window.clearTimeout(finishTimerRef.current), []);

  function skip(): void {
    const elapsedMs = performance.now() - startedAtRef.current;
    if (skippedRef.current || elapsedMs < SKIP_GUARD_MS) {
      return;
    }
    skippedRef.current = true;
    stopPlayingRef.current();
    finishTimerRef.current = window.setTimeout(
      onComplete,
      // 終わり際に飛ばしても、飛ばさないより長く待たせない。
      Math.max(
        0,
        Math.min(CLEAR_HOLD_MS, getClearDurationMs(tentCount) - elapsedMs),
      ),
    );
    onSkip?.();
  }
  const skipByKey = useEffectEvent(skip);

  const skippable = onSkip !== undefined;
  // 完成すると盤面のマスは押せなくなり、フォーカスが外れるので、キーは画面全体で受ける。
  useEffect(() => {
    if (!skippable) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent): void {
      const pressesOtherControl =
        event.target instanceof Element &&
        event.target.closest("button, a") !== null &&
        !containerRef.current?.parentElement?.contains(event.target);
      if (!skipKeys.has(event.key) || pressesOtherControl) {
        return;
      }
      event.preventDefault();
      // 最後の1手のキーを押し続けていても、始まったばかりの演出を飛ばさない。
      if (!event.repeat) {
        skipByKey();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [skippable, containerRef]);

  function handleClick(event: ReactMouseEvent<HTMLButtonElement>): void {
    // 最後のテントを張ったタップの click は、指を離した後に置いたこのボタンへ届くので、押し始めた所で見分ける。
    // 読み上げなどの、押した所を持たない click は `detail` が 0 になる。
    if (event.detail === 0 || pressedOnButtonRef.current) {
      skip();
    }
  }

  if (!skippable) {
    return null;
  }
  // 飛ばした後も残し、続けて押した分を、開いたばかりの次の画面に受けさせない。
  return (
    <button
      type="button"
      aria-label="演出を飛ばす"
      className="absolute inset-0 z-10 cursor-default bg-transparent outline-none"
      onPointerDown={() => {
        pressedOnButtonRef.current = true;
      }}
      onClick={handleClick}
    />
  );
}

/** テントと組の木を、上の行から段ごとに、下に敷いた面と一緒にふくらませて組を見せ、最後にすべてをそろってふくらませる。 */
export function TentsClearAnimation({
  active,
  tentCount,
  onSkip,
  onComplete,
  children,
}: TentsClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <div className="relative size-full">
      <div ref={containerRef} className="size-full">
        {children}
      </div>
      {active && (
        <ClearRun
          containerRef={containerRef}
          tentCount={tentCount}
          onSkip={onSkip}
          onComplete={onComplete}
        />
      )}
    </div>
  );
}

export const _private = {
  CLEAR_HOLD_MS,
  CLEAR_REDUCED_MOTION_HOLD_MS,
  SKIP_GUARD_MS,
};
