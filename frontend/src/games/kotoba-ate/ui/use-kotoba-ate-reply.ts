import { useMemo } from "react";
import type { KotobaAteSlots } from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  collectKotobaAteKanaMarks,
  type KotobaAteMark,
  type KotobaAteMarkedWord,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  type KotobaAteWordRevealControl,
  useWordReveal,
} from "@/games/kotoba-ate/ui/board/use-word-reveal";

type KotobaAteReplyOptions = {
  openedKana: KotobaAteSlots;
  markedWords: readonly KotobaAteMarkedWord[];
  submissionId: number | null;
  onShown?: () => void;
};

export type KotobaAteReply = KotobaAteWordRevealControl & {
  kanaMarks: ReadonlyMap<KotobaAteKana, KotobaAteMark>;
};

export function useKotobaAteReply({
  openedKana,
  markedWords,
  submissionId,
  onShown,
}: KotobaAteReplyOptions): KotobaAteReply {
  const { reveal, finishReveal } = useWordReveal({
    submissionId,
    onSettled: onShown,
  });
  const kanaMarks = useMemo(
    () => collectKotobaAteKanaMarks(markedWords, openedKana),
    [markedWords, openedKana],
  );
  return { reveal, finishReveal, kanaMarks };
}
