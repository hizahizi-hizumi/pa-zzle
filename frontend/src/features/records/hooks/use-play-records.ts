import { startTransition, useEffect, useState } from "react";

import { readPlayRecords } from "@/features/records/storage";
import {
  getPlayHistoryImportCount,
  type PublishedPlayHistory,
  subscribePublishedPlayHistory,
} from "@/features/records/sync/play-history-import";

function readPlayHistory(): PublishedPlayHistory {
  return {
    importCount: getPlayHistoryImportCount(),
    records: readPlayRecords(),
  };
}

/** 画面を開いたときの完了記録を、ほかの端末の分を取り込み終えるたびに読み直して返す。 */
export function usePlayRecords(): PublishedPlayHistory {
  const [shown, setShown] = useState(readPlayHistory);

  useEffect(() => {
    // 図鑑などを求め直すのが重いので、描き直しの途中でも操作を受け付けられるようにする。
    function show(history: PublishedPlayHistory) {
      startTransition(() => setShown(history));
    }
    // 描いてから購読するまでの間に取り込まれている。
    if (shown.importCount !== getPlayHistoryImportCount()) {
      show(readPlayHistory());
    }
    return subscribePublishedPlayHistory(show);
  }, [shown.importCount]);

  return shown;
}
