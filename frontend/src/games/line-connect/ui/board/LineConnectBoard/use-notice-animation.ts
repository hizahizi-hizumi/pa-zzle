import { type RefObject, useLayoutEffect, useRef } from "react";

import type { LineConnectPlayNotice } from "@/games/line-connect/play/use-line-connect-play";
import { animateLineConnectNotice } from "@/games/line-connect/ui/board/animate-notice";

/** 新しい知らせが届いたときだけ動かす。開き直した盤面に残る知らせでは動かさない。 */
export function useNoticeAnimation(
  figureRef: RefObject<SVGSVGElement | null>,
  notice: LineConnectPlayNotice | null,
): void {
  const animatedIdRef = useRef(notice?.id ?? null);

  useLayoutEffect(() => {
    if (notice === null || notice.id === animatedIdRef.current) {
      return;
    }
    animatedIdRef.current = notice.id;
    if (notice.change !== "undone") {
      animateLineConnectNotice(figureRef.current, notice);
    }
  }, [figureRef, notice]);
}
