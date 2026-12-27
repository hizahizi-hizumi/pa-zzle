import { type RefObject, useLayoutEffect, useRef } from "react";

import type { LineConnectPlayNotice } from "@/games/line-connect/play/use-line-connect-play";
import type { LineConnectNotice } from "@/games/line-connect/puzzle/drawing-notice";

/** 新しい知らせが届いたときだけ動かす。開き直した盤面に残る知らせでは動かさない。 */
export function useNoticeAnimation<Target extends Element>(
  targetRef: RefObject<Target | null>,
  notice: LineConnectPlayNotice | null,
  animate: (target: Target | null, notice: LineConnectNotice) => void,
): void {
  const animatedIdRef = useRef(notice?.id ?? null);

  useLayoutEffect(() => {
    if (notice === null || notice.id === animatedIdRef.current) {
      return;
    }
    animatedIdRef.current = notice.id;
    if (notice.change !== "undone") {
      animate(targetRef.current, notice);
    }
  }, [targetRef, notice, animate]);
}
