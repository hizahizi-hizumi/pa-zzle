import {
  getNextKotobaAteKanaForm,
  type KotobaAteKana,
} from "@/games/kotoba-ate/puzzle/kana";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";

/** 言葉の中の場所ごとの文字。文字の無い場所は `null`。 */
export type KotobaAteSlots = readonly (KotobaAteKana | null)[];

export type KotobaAteSlotSelection = {
  index: number;
  origin: "chosen" | "erased";
};

/** 入力中の言葉。場所まで分かった文字は持たず、読むときに `knownKana` から補う。 */
export type KotobaAteDraft = {
  placed: KotobaAteSlots;
  /** 文字を置いた場所の、置いた順。 */
  placedOrder: readonly number[];
  selection: KotobaAteSlotSelection | null;
  /** 場所まで分かった文字を同じ文字で打って、置かずに通り過ぎた場所。 */
  passedIndexes: readonly number[];
};

export const kotobaAteSlotIndexes: readonly number[] = Array.from(
  { length: KOTOBA_ATE_WORD_LENGTH },
  (_, index) => index,
);

export function createKotobaAteDraft(word = ""): KotobaAteDraft {
  return {
    placed: kotobaAteSlotIndexes.map((index) => word[index] ?? null),
    placedOrder: kotobaAteSlotIndexes.slice(0, word.length),
    selection: null,
    passedIndexes: [],
  };
}

function getIndexAfterLastPlaced({ placedOrder }: KotobaAteDraft): number {
  return (placedOrder.at(-1) ?? -1) + 1;
}

/** 次の文字が入る場所。選んだ場所が無ければ、最後に置いた場所から右へ、空いた場所を探す。 */
export function findKotobaAteDraftCursor(
  draft: KotobaAteDraft,
  knownKana: KotobaAteSlots,
): number | null {
  if (draft.selection !== null) {
    return draft.selection.index;
  }
  const start = getIndexAfterLastPlaced(draft);
  return (
    [
      ...kotobaAteSlotIndexes.slice(start),
      ...kotobaAteSlotIndexes.slice(0, start),
    ].find(
      (index) => knownKana[index] === null && draft.placed[index] === null,
    ) ?? null
  );
}

/** 次に置く場所までの間にある、まだ通り過ぎていない、場所まで分かった文字の場所。 */
function listPassableIndexes(
  draft: KotobaAteDraft,
  knownKana: KotobaAteSlots,
): number[] {
  if (draft.selection !== null) {
    return [];
  }
  const start = getIndexAfterLastPlaced(draft);
  const cursor = findKotobaAteDraftCursor(draft, knownKana);
  const end =
    cursor === null || cursor < start ? KOTOBA_ATE_WORD_LENGTH : cursor;
  return kotobaAteSlotIndexes
    .slice(start, end)
    .filter((index) => !draft.passedIndexes.includes(index));
}

/** 文字をこれから何文字受けられるか。 */
export function countKotobaAteDraftRoom(
  draft: KotobaAteDraft,
  knownKana: KotobaAteSlots,
): number {
  const { selection } = draft;
  const emptyCount = readKotobaAteDraftSlots(draft, knownKana).filter(
    (kana, index) => kana === null || index === selection?.index,
  ).length;
  return emptyCount + listPassableIndexes(draft, knownKana).length;
}

export function readKotobaAteDraftSlots(
  { placed }: KotobaAteDraft,
  knownKana: KotobaAteSlots,
): KotobaAteSlots {
  return kotobaAteSlotIndexes.map(
    (index) => placed[index] ?? knownKana[index] ?? null,
  );
}

function replacePlaced(
  { placed }: KotobaAteDraft,
  replacedIndex: number,
  kana: KotobaAteKana | null,
): KotobaAteSlots {
  return placed.map((current, index) =>
    index === replacedIndex ? kana : current,
  );
}

/** 入る場所が無ければ、同じ `draft` を返す。 */
export function placeKanaInKotobaAteDraft(
  draft: KotobaAteDraft,
  kana: KotobaAteKana,
  knownKana: KotobaAteSlots,
): KotobaAteDraft {
  const [nextPassableIndex] = listPassableIndexes(draft, knownKana);
  if (
    nextPassableIndex !== undefined &&
    knownKana[nextPassableIndex] === kana
  ) {
    return {
      ...draft,
      passedIndexes: [...draft.passedIndexes, nextPassableIndex],
    };
  }
  const cursor = findKotobaAteDraftCursor(draft, knownKana);
  return cursor === null
    ? draft
    : {
        ...draft,
        placed: replacePlaced(draft, cursor, kana),
        placedOrder: [
          ...draft.placedOrder.filter((index) => index !== cursor),
          cursor,
        ],
        selection: null,
      };
}

function findErasableIndex({
  placed,
  placedOrder,
  selection,
}: KotobaAteDraft): number | null {
  if (selection?.origin === "chosen") {
    return placed[selection.index] === null ? null : selection.index;
  }
  return placedOrder.at(-1) ?? null;
}

export function canEraseKotobaAteDraft(draft: KotobaAteDraft): boolean {
  return findErasableIndex(draft) !== null;
}

/** 消した場所には、次の文字が入る。 */
export function eraseKanaInKotobaAteDraft(
  draft: KotobaAteDraft,
): KotobaAteDraft {
  const erasedIndex = findErasableIndex(draft);
  return erasedIndex === null
    ? draft
    : {
        placed: replacePlaced(draft, erasedIndex, null),
        placedOrder: draft.placedOrder.filter((index) => index !== erasedIndex),
        selection: { index: erasedIndex, origin: "erased" },
        passedIndexes: draft.passedIndexes.filter(
          (index) => index < erasedIndex,
        ),
      };
}

function findChangeableIndex({
  placed,
  placedOrder,
  selection,
}: KotobaAteDraft): number | null {
  return selection !== null && placed[selection.index] !== null
    ? selection.index
    : (placedOrder.at(-1) ?? null);
}

/** 形を変える操作が効く文字。 */
export function getChangeableKotobaAteKana(
  draft: KotobaAteDraft,
): KotobaAteKana | null {
  const index = findChangeableIndex(draft);
  return index === null ? null : (draft.placed[index] ?? null);
}

export function changeKanaFormInKotobaAteDraft(
  draft: KotobaAteDraft,
): KotobaAteDraft {
  const index = findChangeableIndex(draft);
  const kana = getChangeableKotobaAteKana(draft);
  if (index === null || kana === null) {
    return draft;
  }
  const next = getNextKotobaAteKanaForm(kana);
  return next === kana
    ? draft
    : { ...draft, placed: replacePlaced(draft, index, next) };
}

/** もう一度選ぶと、選ぶのをやめる。 */
export function chooseKotobaAteDraftSlot(
  draft: KotobaAteDraft,
  index: number,
): KotobaAteDraft {
  const { selection } = draft;
  return {
    ...draft,
    selection:
      selection?.origin === "chosen" && selection.index === index
        ? null
        : { index, origin: "chosen" },
  };
}
