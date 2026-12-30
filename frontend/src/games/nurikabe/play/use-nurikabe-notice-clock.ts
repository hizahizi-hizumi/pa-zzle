import { useEffect, useState } from "react";

import {
  getNurikabeSessionNoticeHeldUntil,
  type NurikabeSession,
} from "@/games/nurikabe/session/session";

/** 操作が無くても、控える時間が過ぎたら状態の知らせを出せるよう、状態の知らせを求める時刻を返す。 */
export function useNurikabeNoticeClock(session: NurikabeSession): number {
  const heldUntil = getNurikabeSessionNoticeHeldUntil(session);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (heldUntil === null) {
      return;
    }
    const timer = window.setTimeout(
      // タイマーが早く呼ばれても、控え終える時刻より前の時計にしない。
      () => setNow(Math.max(Date.now(), heldUntil)),
      Math.max(0, heldUntil - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [heldUntil]);
  return now;
}
