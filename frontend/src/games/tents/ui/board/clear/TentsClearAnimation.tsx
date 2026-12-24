import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  DUSK_DELAY_MS,
  DUSK_DURATION_MS,
  EMBER_DURATION_MS,
  EVENING_OFFSET,
  getClearFinishOffsetMs,
  getDuskRatio,
  getSkippedDuskDurationMs,
  LIGHT_DURATION_MS,
  LIGHT_PEAK_OFFSET,
  NIGHT_OFFSET_MS,
} from "@/games/tents/ui/board/clear/clear-timing";
import { campColors } from "@/games/tents/ui/camp-colors";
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
const CLEAR_REDUCED_MOTION_HOLD_MS = NIGHT_OFFSET_MS + 700;
/** 最後のテントを続けて押した分を、演出を飛ばす操作として受けない間。 */
const SKIP_GUARD_MS = 400;

const skipKeys: ReadonlySet<string> = new Set(["Enter", " "]);

// 動きは終わった後に残さない。最後の姿は、完成した盤面の見た目と同じにする。
const groundDuskKeyframes: Keyframe[] = [
  { backgroundColor: campColors.meadow },
  { backgroundColor: campColors.evening, offset: EVENING_OFFSET },
  {},
];

const boardDuskKeyframes: Keyframe[] = [
  { opacity: 0, backgroundColor: campColors["evening-light"], offset: 0 },
  {
    opacity: 0.36,
    backgroundColor: campColors["evening-light"],
    offset: EVENING_OFFSET,
  },
  // 夜へ一度に向かうと途中だけ急に暗くなるので、間の色を挟んで明るさの落ち方をならす。
  { opacity: 0.6, backgroundColor: campColors.nightfall, offset: 0.66 },
];
/** 灯りがともっていく間の夜の濃さ。 */
const DEEPEST_NIGHT_OPACITY = 0.82;

/**
 * 暮れきった夜は、灯りがそろって明るくなる仕上げと一緒に、盤面に重ねた夜の濃さまで明るくする。
 * 暗い盤面から明るい結果の画面へ、急に移らないため。
 */
function createBoardNightKeyframes(
  finishOffsetMs: number,
  durationMs: number,
): Keyframe[] {
  const deepest = {
    opacity: DEEPEST_NIGHT_OPACITY,
    backgroundColor: campColors.night,
  };
  return [
    ...boardDuskKeyframes.map((keyframe) => ({
      ...keyframe,
      offset: ((keyframe.offset ?? 0) * DUSK_DURATION_MS) / durationMs,
    })),
    { ...deepest, offset: DUSK_DURATION_MS / durationMs },
    { ...deepest, offset: (finishOffsetMs - DUSK_DELAY_MS) / durationMs },
    {},
  ];
}

/** 動きを減らす設定では、灯りを動かさず、暮れていく間にそろって浮かび上がらせる。 */
const lightsAppearKeyframes: Keyframe[] = [
  { opacity: 0 },
  { opacity: 0, offset: EVENING_OFFSET },
  {},
];

/** 前の灯りがともった後、続けてともる1つの灯り。`offset` は灯りの動きの中の時刻。 */
function lightUpAt(offset: number): Keyframe[] {
  return [
    { opacity: 0 },
    { opacity: 0, offset },
    { opacity: 1, offset: offset + 0.08 },
    { opacity: 1 },
  ];
}

/** テントに灯りがともり、ロープが組の木へ伸びて下げた灯りが順にともり、最後に木が照らされる。 */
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
  rope: [
    { strokeDashoffset: 1.05 },
    { strokeDashoffset: 1.05, offset: LIGHT_PEAK_OFFSET },
    { strokeDashoffset: 0, offset: 0.8 },
    { strokeDashoffset: 0 },
  ],
  "bulb-0": lightUpAt(0.42),
  "bulb-1": lightUpAt(0.56),
  "bulb-2": lightUpAt(0.7),
  // 最後の濃さは、木に付けた `opacity` に任せる。
  tree: [{ opacity: 0 }, { opacity: 0, offset: 0.72 }, {}],
} as const satisfies Record<string, Keyframe[]>;

const emberKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.2)", offset: 0.35 },
  { transform: "scale(1)" },
];

function listParts(container: HTMLElement, part: string): Element[] {
  return Array.from(container.querySelectorAll(`[data-clear-part="${part}"]`));
}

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

function animateColors(
  container: HTMLElement,
  part: string,
  keyframes: readonly Keyframe[],
  durationMs: number = DUSK_DURATION_MS,
): Animation[] {
  return listParts(container, part).flatMap((element) =>
    animate(element, keyframes, {
      duration: durationMs,
      delay: DUSK_DELAY_MS,
      easing: "linear",
      fill: "backwards",
    }),
  );
}

/** 色だけの移り変わりなので、動きを減らす設定でも流す。切り替えると、急に暗くなるため。 */
function animateDuskWithoutMotion(container: HTMLElement): Animation[] {
  return [
    ...animateColors(container, "ground-dusk", groundDuskKeyframes),
    ...animateColors(container, "board-dusk", [...boardDuskKeyframes, {}]),
    ...animateColors(container, "lights", lightsAppearKeyframes),
  ];
}

function getNightFinishOffsetMs(tentCount: number): number {
  return Math.max(NIGHT_OFFSET_MS, getClearFinishOffsetMs(tentCount));
}

/** 飛ばさなかったときに、演出が始まってから完了を知らせるまでの時間。 */
function getClearDurationMs(tentCount: number): number {
  return prefersReducedMotion()
    ? CLEAR_REDUCED_MOTION_HOLD_MS
    : getNightFinishOffsetMs(tentCount) + EMBER_DURATION_MS + CLEAR_HOLD_MS;
}

function animateDusk(container: HTMLElement, tentCount: number): Animation[] {
  const finishOffsetMs = getNightFinishOffsetMs(tentCount);
  const nightDurationMs = finishOffsetMs + EMBER_DURATION_MS - DUSK_DELAY_MS;
  return [
    ...animateColors(container, "ground-dusk", groundDuskKeyframes),
    ...animateColors(
      container,
      "board-dusk",
      createBoardNightKeyframes(finishOffsetMs, nightDurationMs),
      nightDurationMs,
    ),
  ];
}

/** 演出を飛ばしたとき、今の見た目から最後の姿まで移り変わらせる。 */
function animateToFinalLook(
  container: HTMLElement,
  durationMs: number,
): Animation[] {
  const elements = Array.from(container.querySelectorAll("[data-clear-part]"));
  const currentLooks = elements.map((element) => {
    const { opacity, backgroundColor, strokeDashoffset, transform } =
      getComputedStyle(element);
    return { opacity, backgroundColor, strokeDashoffset, transform };
  });
  return elements.flatMap((element, index) =>
    animate(element, [currentLooks[index] ?? {}, {}], {
      duration: durationMs,
      easing: "linear",
    }),
  );
}

function animateLights(container: HTMLElement, tentCount: number): Animation[] {
  return [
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
        delay: getClearFinishOffsetMs(tentCount),
      }),
    ),
  ];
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
  const [skipped, setSkipped] = useState(false);
  const pressedOnButtonRef = useRef(false);
  /** 飛ばした後に描き直しても、演出を始めから流し直さない。 */
  const skippedRef = useRef(false);
  const startedAtRef = useRef(0);
  const skipGuardedRef = useRef(true);
  const stopPlayingRef = useRef<() => void>(() => {});

  // 完成した姿を一瞬見せてから始まりの姿へ戻らないよう、描く前に動きを当てる。
  useLayoutEffect(() => {
    if (skippedRef.current) {
      return;
    }
    startedAtRef.current = performance.now();
    const container = containerRef.current;
    const colorAnimations =
      container && prefersReducedMotion()
        ? animateDuskWithoutMotion(container)
        : [];
    const cancelMotion = playAnimations({
      animate() {
        return container
          ? [
              ...animateDusk(container, tentCount),
              ...animateLights(container, tentCount),
            ]
          : [];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
    function stopPlaying() {
      cancelMotion();
      for (const animation of colorAnimations) {
        animation.cancel();
      }
    }
    stopPlayingRef.current = stopPlaying;
    return stopPlaying;
  }, [containerRef, tentCount, onComplete]);

  useLayoutEffect(() => {
    if (!skipped) {
      return;
    }
    const container = containerRef.current;
    const elapsedMs = performance.now() - startedAtRef.current;
    const durationMs = getSkippedDuskDurationMs(getDuskRatio(elapsedMs));
    // 今の見た目を読んでから、流れている動きを止める。
    const animations = container
      ? animateToFinalLook(container, durationMs)
      : [];
    stopPlayingRef.current();
    const timer = window.setTimeout(
      onComplete,
      // 終わり際に飛ばしても、飛ばさないより長く待たせない。
      Math.max(
        0,
        Math.min(
          durationMs + CLEAR_HOLD_MS,
          getClearDurationMs(tentCount) - elapsedMs,
        ),
      ),
    );
    return () => {
      window.clearTimeout(timer);
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [containerRef, skipped, tentCount, onComplete]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      skipGuardedRef.current = false;
    }, SKIP_GUARD_MS);
    return () => window.clearTimeout(timer);
  }, []);

  function skip(): void {
    if (!skipped && !skipGuardedRef.current) {
      skippedRef.current = true;
      setSkipped(true);
      onSkip?.();
    }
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

/** 日がゆっくり暮れ、暗くなりきる前に、テントに上の行から段ごとに灯りがともって組の木まで灯りが渡り、最後にそろって明るくなる。 */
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
