import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useMemo,
  useRef,
} from "react";

const CLICK_AFTER_TOUCH_TAP_MS = 700;

export type TapHandlers = {
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
  onClick: (event: ReactMouseEvent<HTMLElement>) => void;
};

/** `aria-disabled` のボタンはフォーカスを残したまま押せなくしているので、`disabled` と同じく押さなかったことにする。 */
function isDisabled(element: HTMLElement): boolean {
  return element.matches(':disabled, [aria-disabled="true"]');
}

export function isInsideElement(
  event: ReactPointerEvent<HTMLElement>,
): boolean {
  const rect = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX >= rect.left &&
    event.clientX <= rect.right &&
    event.clientY >= rect.top &&
    event.clientY <= rect.bottom
  );
}

// iOS Safari は近接する連続タップをダブルタップと扱い、2回目の click を1回目の位置へ送る。隣接ボタン全体で記録を共有して、その誤配信を抑える。
export function useTouchTap(): {
  getTapHandlers: (onTap: () => void) => TapHandlers;
} {
  const lastTouchTapAtRef = useRef<number | null>(null);

  return useMemo(
    () => ({
      getTapHandlers(onTap: () => void): TapHandlers {
        return {
          onPointerUp(event) {
            if (event.pointerType === "mouse" || !event.isPrimary) return;
            if (isDisabled(event.currentTarget)) return;
            if (!isInsideElement(event)) return;
            lastTouchTapAtRef.current = event.timeStamp;
            onTap();
          },
          onClick(event) {
            if (isDisabled(event.currentTarget)) return;
            const lastTouchTapAt = lastTouchTapAtRef.current;
            if (
              event.detail !== 0 &&
              lastTouchTapAt !== null &&
              event.timeStamp - lastTouchTapAt < CLICK_AFTER_TOUCH_TAP_MS
            ) {
              return;
            }
            onTap();
          },
        };
      },
    }),
    [],
  );
}
