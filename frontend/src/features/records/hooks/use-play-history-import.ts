import { useEffect, useEffectEvent } from "react";
import { flushSync } from "react-dom";

import { subscribePlayHistoryImport } from "@/features/records/sync/play-history-import";

/** ほかの端末の履歴を保存した直後の、まだ画面に見せていないときに `onImport` を呼び、その更新をすぐに描く。取り込む前に見せていたものを残すのに使う。 */
export function usePlayHistoryImport(onImport: () => void): void {
  const handleImport = useEffectEvent(() => flushSync(onImport));
  useEffect(() => subscribePlayHistoryImport(() => handleImport()), []);
}
