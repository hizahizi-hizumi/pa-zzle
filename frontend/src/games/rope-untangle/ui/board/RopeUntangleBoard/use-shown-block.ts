import { useEffect, useState } from "react";

import type { RopeUntangleBlockNotice } from "@/games/rope-untangle/play/use-rope-untangle-play";
import type { RopeUntangleEndBlock } from "@/games/rope-untangle/puzzle/rules";

/**
 * 指を離した後に、知らせを残す長さ。
 * 留めてある端の印は、押した所だけを見れば分かる。上に乗っているロープは、盤を横切って何本もあるので、目で追える長さにする。
 */
const BLOCK_NOTICE_HOLD_MS = {
  pinned: 800,
  covered: 1_600,
} as const satisfies Record<RopeUntangleEndBlock["reason"], number>;

/** 今見せる知らせ。動かせない端を押さえている間は消さず、離してからしばらく残す。 */
export function useShownBlock(
  notice: RopeUntangleBlockNotice | null,
  holdsBlockedEnd: boolean,
): RopeUntangleBlockNotice | null {
  const [endedNoticeId, setEndedNoticeId] = useState(notice?.id ?? null);
  const shownNotice =
    notice === null || notice.id === endedNoticeId ? null : notice;
  const shownNoticeId = shownNotice?.id ?? null;
  const shownReason = shownNotice?.block.reason ?? null;

  useEffect(() => {
    if (shownNoticeId === null || shownReason === null || holdsBlockedEnd) {
      return;
    }
    const timer = window.setTimeout(
      () => setEndedNoticeId(shownNoticeId),
      BLOCK_NOTICE_HOLD_MS[shownReason],
    );
    return () => window.clearTimeout(timer);
  }, [shownNoticeId, shownReason, holdsBlockedEnd]);

  return shownNotice;
}

export const _private = { BLOCK_NOTICE_HOLD_MS };
