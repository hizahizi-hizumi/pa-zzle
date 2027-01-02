import { useEffect, useEffectEvent, useState } from "react";

import type { TsumeReversiOperation } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import type { TsumeReversiSessionPhase } from "@/games/tsume-reversi/session/session";
import { getTsumeReversiFlipsDurationMs } from "@/games/tsume-reversi/ui/board/stone-flip";

/** 白が残ってどちらも打てなくなったことを、最後の石が裏返り終えてから知らせる。 */
export function useSettledStuck(
  phase: TsumeReversiSessionPhase,
  operation: TsumeReversiOperation | null,
  onSettled?: () => void,
): boolean {
  const stuck = phase === "stuck";
  // 読み込み直した盤には裏返りが無いので、すぐに知らせる。
  const [settled, setSettled] = useState(stuck);
  const settle = useEffectEvent(function settle() {
    setSettled(true);
    onSettled?.();
  });
  const getDelayMs = useEffectEvent(() =>
    operation?.type === "placed"
      ? getTsumeReversiFlipsDurationMs(operation.placement)
      : 0,
  );

  useEffect(() => {
    if (!stuck || settled) {
      return;
    }
    const timer = window.setTimeout(settle, getDelayMs());
    return () => window.clearTimeout(timer);
  }, [stuck, settled]);

  useEffect(() => {
    if (!stuck) {
      return;
    }
    return () => setSettled(false);
  }, [stuck]);

  return stuck && settled;
}
