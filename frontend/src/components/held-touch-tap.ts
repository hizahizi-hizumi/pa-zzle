import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
} from "react";
import { flushSync } from "react-dom";

import {
  type OverlappingTapHandlers,
  useOverlappingTouchTap,
} from "@/components/touch-tap";

/** 指を離す前に次の指がどこかへ触れたら、そこで押したことにして、次の指の操作に効かせる。押し1回につき、知らせるのも1回。 */
export function useHeldTouchTap(): {
  getTapHandlers: (onTap: () => void) => OverlappingTapHandlers;
} {
  const { getTapHandlers } = useOverlappingTouchTap();
  const stopWaitingRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopWaitingRef.current?.(), []);

  function waitForNextTouch(onNextTouch: () => void): void {
    stopWaitingRef.current?.();
    const controller = new AbortController();
    stopWaitingRef.current = () => controller.abort();
    window.addEventListener("pointerdown", () => flushSync(onNextTouch), {
      capture: true,
      once: true,
      signal: controller.signal,
    });
  }

  return {
    getTapHandlers(onTap) {
      const handlers = getTapHandlers(onTap);
      return {
        ...handlers,
        onPointerDown(event: ReactPointerEvent<HTMLElement>) {
          handlers.onPointerDown(event);
          if (event.pointerType !== "mouse") {
            waitForNextTouch(() => {
              // 元の指を離したときに、もう一度押したことにしない。
              handlers.onPointerCancel(event);
              onTap();
            });
          }
        },
        onPointerUp(event: ReactPointerEvent<HTMLElement>) {
          stopWaitingRef.current?.();
          handlers.onPointerUp(event);
        },
        onPointerCancel(event: ReactPointerEvent<HTMLElement>) {
          stopWaitingRef.current?.();
          handlers.onPointerCancel(event);
        },
      };
    },
  };
}
