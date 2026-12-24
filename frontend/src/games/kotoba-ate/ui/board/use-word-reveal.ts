import { useEffect, useState } from "react";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import {
  getRevealShownMs,
  REVEAL_SETTLED_MS,
} from "@/games/kotoba-ate/ui/board/board-timing";
import { prefersReducedMotion } from "@/lib/motion";

export type KotobaAteWordReveal = {
  revealedKanaCount: number;
  settled: boolean;
};

const revealedWord: KotobaAteWordReveal = {
  revealedKanaCount: KOTOBA_ATE_WORD_LENGTH,
  settled: true,
};

const hiddenWord: KotobaAteWordReveal = {
  revealedKanaCount: 0,
  settled: false,
};

export function useWordReveal(
  submissionId: number | null,
): KotobaAteWordReveal {
  const [progress, setProgress] = useState<
    { submissionId: number } & KotobaAteWordReveal
  >();
  const animated = submissionId !== null && !prefersReducedMotion();

  useEffect(() => {
    if (submissionId === null || !animated) {
      return;
    }
    const timers = Array.from({ length: KOTOBA_ATE_WORD_LENGTH }, (_, index) =>
      window.setTimeout(
        () =>
          setProgress({
            submissionId,
            revealedKanaCount: index + 1,
            settled: false,
          }),
        getRevealShownMs(index),
      ),
    );
    timers.push(
      window.setTimeout(
        () => setProgress({ submissionId, ...revealedWord }),
        REVEAL_SETTLED_MS,
      ),
    );
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [submissionId, animated]);

  if (!animated) {
    return revealedWord;
  }
  return progress?.submissionId === submissionId ? progress : hiddenWord;
}
