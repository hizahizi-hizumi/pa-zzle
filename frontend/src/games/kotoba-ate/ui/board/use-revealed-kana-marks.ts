import { useMemo } from "react";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  collectKotobaAteKanaMarks,
  type KotobaAteMark,
  type KotobaAteMarkedWord,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  type KotobaAteWordReveal,
  useWordReveal,
} from "@/games/kotoba-ate/ui/board/use-word-reveal";

export type RevealedKanaMarks = {
  reveal: KotobaAteWordReveal;
  kanaMarks: ReadonlyMap<KotobaAteKana, KotobaAteMark>;
};

// キーの色が、まだめくれていない文字の結果を先に見せないようにする。
function concealLatestMarks(
  markedWords: readonly KotobaAteMarkedWord[],
  revealedKanaCount: number,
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

export function useRevealedKanaMarks(
  markedWords: readonly KotobaAteMarkedWord[],
  latestSubmissionId: number | null,
): RevealedKanaMarks {
  const reveal = useWordReveal(latestSubmissionId);
  const kanaMarks = useMemo(
    () =>
      collectKotobaAteKanaMarks(
        concealLatestMarks(markedWords, reveal.revealedKanaCount),
      ),
    [markedWords, reveal.revealedKanaCount],
  );
  return { reveal, kanaMarks };
}
