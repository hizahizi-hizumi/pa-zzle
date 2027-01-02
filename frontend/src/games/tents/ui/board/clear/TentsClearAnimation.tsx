import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from "react";

import { RuleClearWipe, skipRuleClearWipe } from "@/components/RuleClearWipe";

type TentsClearAnimationProps = {
  active: boolean;
  cleared: boolean;
  /** 渡すと、盤面を押すかキーで、演出を最後の姿まで飛ばせる。飛ばしたときに、残りの音を止めるために呼ぶ。 */
  onSkip?: () => void;
  onComplete: () => void;
  children: (cleared: boolean) => ReactNode;
};

const CLEAR_REDUCED_MOTION_HOLD_MS = 900;
/** 最後のテントを続けて押した分を、演出を飛ばす操作として受けない間。 */
const SKIP_GUARD_MS = 400;
const skipKeys: ReadonlySet<string> = new Set(["Enter", " "]);

type ClearSkipProps = {
  containerRef: RefObject<HTMLDivElement | null>;
  onSkip: () => void;
};

/** 演出が流れている間だけ置く。 */
function ClearSkip({ containerRef, onSkip }: ClearSkipProps) {
  const pressedOnButtonRef = useRef(false);
  const skippedRef = useRef(false);
  const startedAtRef = useRef(0);

  useLayoutEffect(() => {
    startedAtRef.current = performance.now();
  }, []);

  function skip(): void {
    const elapsedMs = performance.now() - startedAtRef.current;
    if (skippedRef.current || elapsedMs < SKIP_GUARD_MS) {
      return;
    }
    skippedRef.current = true;
    skipRuleClearWipe(containerRef.current);
    onSkip();
  }
  const skipByKey = useEffectEvent(skip);

  // 完成すると盤面のマスは押せなくなり、フォーカスが外れるので、キーは画面全体で受ける。
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      const pressesOtherControl =
        event.target instanceof Element &&
        event.target.closest("button, a") !== null &&
        !containerRef.current?.contains(event.target);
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
  }, [containerRef]);

  function handleClick(event: ReactMouseEvent<HTMLButtonElement>): void {
    // 最後のテントを張ったタップの click は、指を離した後に置いたこのボタンへ届くので、押し始めた所で見分ける。
    // 読み上げなどの、押した所を持たない click は `detail` が 0 になる。
    if (event.detail === 0 || pressedOnButtonRef.current) {
      skip();
    }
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

/** 途中の姿から、木とテントの組を面で見せる完成の姿へ、境目を1回通して替える。 */
export function TentsClearAnimation({
  active,
  cleared,
  onSkip,
  onComplete,
  children,
}: TentsClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={containerRef} className="relative size-full">
      <RuleClearWipe
        active={active}
        cleared={cleared}
        reducedMotionHoldMs={CLEAR_REDUCED_MOTION_HOLD_MS}
        className="size-full"
        onComplete={onComplete}
      >
        {children}
      </RuleClearWipe>
      {active && onSkip !== undefined && (
        <ClearSkip containerRef={containerRef} onSkip={onSkip} />
      )}
    </div>
  );
}
