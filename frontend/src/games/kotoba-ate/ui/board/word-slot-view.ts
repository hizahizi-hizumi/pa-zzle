import {
  findKotobaAteDraftCursor,
  findKotobaAtePendingRomajiIndex,
  type KotobaAteDraft,
  type KotobaAteSlots,
} from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  type KotobaAteMarkedWord,
  listKotobaAteKnownKana,
} from "@/games/kotoba-ate/puzzle/rules";

export type KotobaAteWordSlotContent =
  | { type: "empty" }
  | { type: "known"; kana: KotobaAteKana }
  | {
      type: "placed";
      kana: KotobaAteKana;
      /** 別の文字を置いて隠れた、場所まで分かった文字。 */
      coveredKana: KotobaAteKana | null;
    }
  | { type: "pending"; romaji: string };

/** 今の言葉の1つの場所に見せるもの。 */
export type KotobaAteWordSlotView = {
  content: KotobaAteWordSlotContent;
  receivesNextKana: boolean;
};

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
  draft,
  pendingRomaji,
  acceptsInput,
}: {
  openedKana: KotobaAteSlots;
  markedWords: readonly KotobaAteMarkedWord[];
  draft: KotobaAteDraft;
  pendingRomaji: string;
  acceptsInput: boolean;
}): KotobaAteWordSlotView[] {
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
