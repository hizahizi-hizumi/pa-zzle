import { useState } from "react";

import type { LineConnectPlayNotice } from "@/games/line-connect/play/use-line-connect-play";
import type { LineConnectRecentCut } from "@/games/line-connect/ui/board/recent-cut";

function updateRecentCuts(
  recentCuts: readonly LineConnectRecentCut[],
  notice: LineConnectPlayNotice | null,
): readonly LineConnectRecentCut[] {
  if (notice === null || notice.change === "undone") {
    return [];
  }
  if (notice.change !== "cut") {
    return recentCuts;
  }
  const cutLines = new Set(notice.cuts.map(({ line }) => line));
  return [
    ...recentCuts.filter(({ line }) => !cutLines.has(line)),
    ...notice.cuts.map((cut) => ({ ...cut, noticeId: notice.id })),
  ];
}

/**
 * 線ごとの、いちばん新しい切れ方。
 * 太い線が引く動きの途中に、続きのなぞりや指を離したことの知らせが届いても、動きの部品を盤面に残すために持つ。
 */
export function useRecentCuts(
  notice: LineConnectPlayNotice | null,
): readonly LineConnectRecentCut[] {
  // 開き直した盤面に残る知らせは、もう動かさない。
  const [recent, setRecent] = useState({
    notice,
    cuts: [] as readonly LineConnectRecentCut[],
  });
  if (recent.notice === notice) {
    return recent.cuts;
  }
  const cuts = updateRecentCuts(recent.cuts, notice);
  setRecent({ notice, cuts });
  return cuts;
}
