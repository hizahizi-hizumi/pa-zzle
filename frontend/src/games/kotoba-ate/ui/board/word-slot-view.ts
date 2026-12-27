import {
  findKotobaAteDraftCursor,
  findKotobaAtePendingRomajiIndex,
  type KotobaAteDraft,
  type KotobaAteSlots,
} from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  type KotobaAteMark,
  type KotobaAteMarkedWord,
  listKotobaAteKnownKana,
} from "@/games/kotoba-ate/puzzle/rules";
import type { KotobaAteWordReveal } from "@/games/kotoba-ate/ui/board/use-word-reveal";

export type KotobaAteWordSlotContent =
  | { type: "empty" }
  | { type: "known"; kana: KotobaAteKana }
  | {
      type: "placed";
      kana: KotobaAteKana;
      /** 別の文字を置いて隠れた、場所まで分かった文字。 */
      coveredKana: KotobaAteKana | null;
    }
  | { type: "pending"; romaji: string }
  | {
      type: "waiting";
      kana: KotobaAteKana;
      known: boolean;
      coveredKana: KotobaAteKana | null;
    }
  | {
      type: "replied";
      kana: KotobaAteKana;
      mark: KotobaAteMark;
      coveredKana: KotobaAteKana | null;
    };

/** 今の言葉の1つの場所に見せるもの。 */
export type KotobaAteWordSlotView = {
  content: KotobaAteWordSlotContent;
  receivesNextKana: boolean;
};

function listReplyViews(
  markedWords: readonly KotobaAteMarkedWord[],
  openedKana: KotobaAteSlots,
  { revealedKanaCount }: KotobaAteWordReveal,
): KotobaAteWordSlotView[] {
  const latest = markedWords.at(-1);
  const knownKana = listKotobaAteKnownKana(
    markedWords.slice(0, -1),
    openedKana,
  );
  return Array.from(latest?.word ?? "", (kana, index) => {
    const mark = latest?.marks[index];
    const known = knownKana[index] === kana;
    const coveredKana = known ? null : (knownKana[index] ?? null);
    return {
      content:
        mark !== undefined && index < revealedKanaCount
          ? { type: "replied", kana, mark, coveredKana }
          : { type: "waiting", kana, known, coveredKana },
      receivesNextKana: false,
    };
  });
}

function getDraftSlotContent(
  { placed }: KotobaAteDraft,
  knownKana: KotobaAteSlots,
  index: number,
): KotobaAteWordSlotContent {
  const known = knownKana[index] ?? null;
  const kana = placed[index] ?? known;
  if (kana === null) {
    return { type: "empty" };
  }
  return kana === known
    ? { type: "known", kana }
    : { type: "placed", kana, coveredKana: known };
}

export function listKotobaAteWordSlotViews({
  openedKana,
  markedWords,
  reveal,
  draft,
  pendingRomaji,
  acceptsInput,
}: {
  openedKana: KotobaAteSlots;
  markedWords: readonly KotobaAteMarkedWord[];
  reveal: KotobaAteWordReveal;
  draft: KotobaAteDraft;
  pendingRomaji: string;
  acceptsInput: boolean;
}): KotobaAteWordSlotView[] {
  if (!reveal.settled) {
    return listReplyViews(markedWords, openedKana, reveal);
  }
  const knownKana = listKotobaAteKnownKana(markedWords, openedKana);
  const nextIndex = acceptsInput
    ? findKotobaAteDraftCursor(draft, knownKana)
    : null;
  const pendingIndex =
    acceptsInput && pendingRomaji !== ""
      ? findKotobaAtePendingRomajiIndex(draft, knownKana)
      : null;
  return knownKana.map((_, index) => ({
    content:
      index === pendingIndex
        ? { type: "pending", romaji: pendingRomaji }
        : getDraftSlotContent(draft, knownKana, index),
    receivesNextKana: index === nextIndex,
  }));
}
