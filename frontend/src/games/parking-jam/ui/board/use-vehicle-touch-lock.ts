import { type RefObject, useEffect } from "react";

const LOCKED_TARGET_SELECTOR =
  ".parking-jam-car, .parking-jam-direction-control";

export function useVehicleTouchLock(
  boardRef: RefObject<SVGSVGElement | null>,
  enabled: boolean,
): void {
  useEffect(() => {
    const board = boardRef.current;
    if (!enabled || board === null) {
      return;
    }
    let locked = false;
    function handleTouchStart(event: TouchEvent): void {
      locked =
        event.touches.length === 1 &&
        event.target instanceof Element &&
        event.target.closest(LOCKED_TARGET_SELECTOR) !== null;
    }
    function handleTouchMove(event: TouchEvent): void {
      if (locked && event.cancelable) {
        event.preventDefault();
      }
    }
    board.addEventListener("touchstart", handleTouchStart, { passive: true });
    // 既定の働きを取り消すので、受け手を passive にしない。
    // SVG の要素単位でスクロールを制御するため、touchmove の既定動作を取り消せるようにする。
    board.addEventListener("touchmove", handleTouchMove, { passive: false });
    return () => {
      board.removeEventListener("touchstart", handleTouchStart);
      board.removeEventListener("touchmove", handleTouchMove);
    };
  }, [boardRef, enabled]);
}
