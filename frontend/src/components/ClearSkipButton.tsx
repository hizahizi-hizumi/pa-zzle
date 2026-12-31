import { useEffect, useEffectEvent, useRef } from "react";

import { cancelPendingSounds } from "@/lib/audio/sound-effects";

/** 最後の1手を続けて押した分を、演出を飛ばす操作として受けない間。 */
export const CLEAR_SKIP_GUARD_MS = 400;

type ClearSkipButtonProps = { onSkip: () => void };

/** 完成の演出の間だけ置く。いちばん近い `relative` の範囲のどこを押しても、演出と、残りの音を飛ばせるようにする。 */
export function ClearSkipButton({ onSkip }: ClearSkipButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const shownAtRef = useRef(0);

  function skip(): void {
    if (performance.now() - shownAtRef.current >= CLEAR_SKIP_GUARD_MS) {
      cancelPendingSounds();
      onSkip();
    }
  }
  const handleTouchEnd = useEffectEvent((event: TouchEvent) => {
    event.preventDefault();
    skip();
  });

  useEffect(() => {
    shownAtRef.current = performance.now();
    // 盤の上で指をはじいて離した直後は、Chromium がタップの click を捨てるので、指が離れたことを直に受ける。
    // 続けて来る click が結果の画面を押さないよう取り消す。React の touchend は取り消せない。
    const button = buttonRef.current;
    function listener(event: TouchEvent) {
      handleTouchEnd(event);
    }
    button?.addEventListener("touchend", listener, { passive: false });
    return () => button?.removeEventListener("touchend", listener);
  }, []);

  // 最後の1手を打ったマスは押せなくなってフォーカスを失うので、キーはページ全体で受ける。
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }
    const control =
      event.target instanceof Element
        ? event.target.closest("button, a, [role=menu], [role=dialog]")
        : null;
    // 演出がダイアログの中にあるときは、そのダイアログで押したキーを受ける。
    if (control !== null && !control.contains(buttonRef.current)) {
      return;
    }
    event.preventDefault();
    // 最後の1手のキーを押し続けただけで、演出を飛ばさない。
    if (!event.repeat) {
      skip();
    }
  });
  useEffect(() => {
    function listener(event: KeyboardEvent) {
      handleKeyDown(event);
    }
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label="演出を飛ばす"
      className="absolute inset-0 z-10 cursor-default touch-none bg-transparent outline-none"
      onClick={skip}
    />
  );
}
