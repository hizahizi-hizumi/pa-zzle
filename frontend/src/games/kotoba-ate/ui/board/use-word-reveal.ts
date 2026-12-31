import { useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { REPLY_SETTLE_MS } from "@/games/kotoba-ate/ui/board/kana-change-motion";
import { prefersReducedMotion } from "@/lib/motion";

export type KotobaAteWordReveal = {
  /** 決定した言葉への返事が、出終わったか。 */
  settled: boolean;
};

type WordRevealOptions = {
  /** いちばん新しい言葉を決定した操作。開き直したプレイのように、返事を見せ直さない間は `null`。 */
  submissionId: number | null;
  onSettled?: () => void;
};

export const revealedKotobaAteWord: KotobaAteWordReveal = { settled: true };

const replyingWord: KotobaAteWordReveal = { settled: false };

export type KotobaAteWordRevealControl = {
  reveal: KotobaAteWordReveal;
  /** 返事の途中なら、すぐに終わらせる。 */
  finishReveal: () => void;
};

export function useWordReveal({
  submissionId,
  onSettled,
}: WordRevealOptions): KotobaAteWordRevealControl {
  const [settledId, setSettledId] = useState<number | null>(null);
  const animated = submissionId !== null && !prefersReducedMotion();
  const settled = !animated || settledId === submissionId;

  function settle(id: number) {
    setSettledId(id);
    onSettled?.();
  }

  const settleOnTime = useEffectEvent(settle);

  useEffect(() => {
    if (submissionId === null || !animated || settled) {
      return;
    }
    const timer = window.setTimeout(
      () => settleOnTime(submissionId),
      REPLY_SETTLE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [submissionId, animated, settled]);

  // 動かさずに見せるときは、返事を出した同じ描画で終わりまで進める。
  useLayoutEffect(() => {
    if (submissionId !== null && !animated) {
      settleOnTime(submissionId);
    }
  }, [submissionId, animated]);

  return {
    reveal: settled ? revealedKotobaAteWord : replyingWord,
    finishReveal() {
      if (submissionId !== null && !settled) {
        settle(submissionId);
      }
    },
  };
}
