import { useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import type { KotobaAteSlots } from "@/games/kotoba-ate/puzzle/draft";
import type {
  KotobaAteMark,
  KotobaAteMarkedWord,
} from "@/games/kotoba-ate/puzzle/rules";
import { planKotobaAteReply } from "@/games/kotoba-ate/ui/board/reply-timing";
import { prefersReducedMotion } from "@/lib/motion";

export type KotobaAteWordReveal = {
  revealedKanaCount: number;
  settled: boolean;
};

type WordRevealOptions = {
  openedKana: KotobaAteSlots;
  markedWords: readonly KotobaAteMarkedWord[];
  /** いちばん新しい言葉を決定した操作。開き直したプレイのように、返事を見せ直さない間は `null`。 */
  submissionId: number | null;
  onRevealKana?: (mark: KotobaAteMark) => void;
  onSettled?: () => void;
};

export const revealedKotobaAteWord: KotobaAteWordReveal = {
  revealedKanaCount: Number.POSITIVE_INFINITY,
  settled: true,
};

const hiddenWord: KotobaAteWordReveal = {
  revealedKanaCount: 0,
  settled: false,
};

export type KotobaAteWordRevealControl = {
  reveal: KotobaAteWordReveal;
  /** 返事の途中なら、残りをすぐに見せる。 */
  finishReveal: () => void;
};

export function useWordReveal({
  openedKana,
  markedWords,
  submissionId,
  onRevealKana,
  onSettled,
}: WordRevealOptions): KotobaAteWordRevealControl {
  const [shown, setShown] = useState<
    { submissionId: number } & KotobaAteWordReveal
  >();
  const animated = submissionId !== null && !prefersReducedMotion();
  const reveal = !animated
    ? revealedKotobaAteWord
    : shown?.submissionId === submissionId
      ? shown
      : hiddenWord;
  const { settled } = reveal;

  function settle(id: number) {
    setShown({ submissionId: id, ...revealedKotobaAteWord });
    onSettled?.();
  }

  const revealKana = useEffectEvent(function revealKana(
    id: number,
    index: number,
  ) {
    const mark = markedWords.at(-1)?.marks[index];
    if (mark !== undefined) {
      onRevealKana?.(mark);
    }
    setShown({
      submissionId: id,
      revealedKanaCount: index + 1,
      settled: false,
    });
  });
  const settleOnTime = useEffectEvent(settle);
  const planReply = useEffectEvent(() =>
    planKotobaAteReply(markedWords, openedKana),
  );

  useEffect(() => {
    if (submissionId === null || !animated || settled) {
      return;
    }
    const { revealAtMs, settledMs } = planReply();
    const timers = [
      ...revealAtMs.map((revealedAt, index) =>
        window.setTimeout(() => revealKana(submissionId, index), revealedAt),
      ),
      window.setTimeout(() => settleOnTime(submissionId), settledMs),
    ];
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [submissionId, animated, settled]);

  // 動かさずに見せるときは、返事を出した同じ描画で終わりまで進める。
  useLayoutEffect(() => {
    if (submissionId !== null && !animated) {
      settleOnTime(submissionId);
    }
  }, [submissionId, animated]);

  return {
    reveal,
    finishReveal() {
      if (submissionId !== null && !settled) {
        settle(submissionId);
      }
    },
  };
}

/** いちばん新しい言葉の、まだ返事の出ていない文字を除く。 */
export function listRevealedKotobaAteWords(
  markedWords: readonly KotobaAteMarkedWord[],
  { revealedKanaCount }: KotobaAteWordReveal,
): readonly KotobaAteMarkedWord[] {
  const latest = markedWords.at(-1);
  return latest === undefined
    ? markedWords
    : [
        ...markedWords.slice(0, -1),
        {
          word: latest.word.slice(0, revealedKanaCount),
          marks: latest.marks.slice(0, revealedKanaCount),
        },
      ];
}
