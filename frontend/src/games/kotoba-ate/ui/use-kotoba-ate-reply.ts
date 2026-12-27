import { useMemo } from "react";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import type { KotobaAteSlots } from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  collectKotobaAteKanaMarks,
  type KotobaAteMark,
  type KotobaAteMarkedWord,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  type KotobaAteWordRevealControl,
  listRevealedKotobaAteWords,
  useWordReveal,
} from "@/games/kotoba-ate/ui/board/use-word-reveal";
import {
  playReplySettledSound,
  playRevealedKanaSound,
} from "@/games/kotoba-ate/ui/use-kotoba-ate-sound-effects";

type KotobaAteReplyOptions = {
  openedKana: KotobaAteSlots;
  markedWords: readonly KotobaAteMarkedWord[];
  submissionId: number | null;
  operation: KotobaAteOperation | null;
  onShown?: () => void;
};

export type KotobaAteReply = KotobaAteWordRevealControl & {
  /** 返事の出た文字だけの、キーに付ける結果。 */
  kanaMarks: ReadonlyMap<KotobaAteKana, KotobaAteMark>;
};

/** 決定した言葉への返事を、1文字ずつ、音と一緒に見せる。 */
export function useKotobaAteReply({
  openedKana,
  markedWords,
  submissionId,
  operation,
  onShown,
}: KotobaAteReplyOptions): KotobaAteReply {
  const { reveal, finishReveal } = useWordReveal({
    openedKana,
    markedWords,
    submissionId,
    onRevealKana: playRevealedKanaSound,
    onSettled() {
      playReplySettledSound(operation);
      onShown?.();
    },
  });
  const kanaMarks = useMemo(
    () =>
      collectKotobaAteKanaMarks(
        listRevealedKotobaAteWords(markedWords, reveal),
        openedKana,
      ),
    [markedWords, reveal, openedKana],
  );
  return { reveal, finishReveal, kanaMarks };
}
