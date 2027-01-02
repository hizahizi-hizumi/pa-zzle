import { useEffect, useState } from "react";

import type { RopeUntangleBlockNotice } from "@/games/rope-untangle/play/use-rope-untangle-play";

/** 指に隠れていた印を、離した後に見届けられる長さ。 */
const BLOCK_NOTICE_HOLD_MS = 800;

/** 今見せる知らせ。動かせない端を押さえている間は消さず、離してからしばらく残す。 */
export function useShownBlock(
  notice: RopeUntangleBlockNotice | null,
  holdsBlockedEnd: boolean,
): RopeUntangleBlockNotice | null {
  const [endedNoticeId, setEndedNoticeId] = useState(notice?.id ?? null);
  const shownNotice =
    notice === null || notice.id === endedNoticeId ? null : notice;
  const shownNoticeId = shownNotice?.id ?? null;

  useEffect(() => {
    if (shownNoticeId === null || holdsBlockedEnd) {
      return;
    }
    const timer = window.setTimeout(
      () => setEndedNoticeId(shownNoticeId),
      BLOCK_NOTICE_HOLD_MS,
    );
    return () => window.clearTimeout(timer);
  }, [shownNoticeId, holdsBlockedEnd]);

  return shownNotice;
}

export const _private = { BLOCK_NOTICE_HOLD_MS };
