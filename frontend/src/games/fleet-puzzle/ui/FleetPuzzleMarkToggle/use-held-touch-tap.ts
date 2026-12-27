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

/** 指を離す前に次の指がどこかへ触れたら、そこで押したことにして、次の指の操作に効かせる。 */
export function useHeldTouchTap(): {
  getTapHandlers: (onTap: () => void) => OverlappingTapHandlers;
} {
  const { getTapHandlers } = useOverlappingTouchTap();
  const stopWaitingRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopWaitingRef.current?.(), []);

  function waitForNextTouch(onTap: () => void): void {
    stopWaitingRef.current?.();
    const controller = new AbortController();
    stopWaitingRef.current = () => controller.abort();
    window.addEventListener("pointerdown", () => flushSync(onTap), {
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
            waitForNextTouch(onTap);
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
