import {
  getNextKotobaAteKanaForm,
  type KotobaAteKana,
} from "@/games/kotoba-ate/puzzle/kana";

/** 言葉の中の場所ごとの文字。文字の無い場所は `null`。 */
export type KotobaAteSlots = readonly (KotobaAteKana | null)[];

export type KotobaAteSlotSelection = {
  index: number;
  origin: "chosen" | "erased";
};

/** 文字を入れた操作。場所まで分かった文字と同じ文字を、通り過ぎとみなすかが違う。 */
export type KotobaAteKanaSource = "key" | "romaji" | "unlocatedKana";

/** 入力中の言葉。場所まで分かった文字は持たず、読むときに `knownKana` から補う。 */
export type KotobaAteDraft = {
  placed: KotobaAteSlots;
  /** 文字を置いた場所の、置いた順。 */
  placedOrder: readonly number[];
  selection: KotobaAteSlotSelection | null;
  /** 最後に文字を置いてから、場所まで分かった文字を同じ文字で打って、置かずに通り過ぎた場所。 */
  passedIndexes: readonly number[];
};

export function listKotobaAteSlotIndexes(wordLength: number): number[] {
  return Array.from({ length: wordLength }, (_, index) => index);
}

export function createKotobaAteDraft(
  wordLength: number,
  word = "",
): KotobaAteDraft {
  const slotIndexes = listKotobaAteSlotIndexes(wordLength);
  return {
    placed: slotIndexes.map((index) => word[index] ?? null),
    placedOrder: slotIndexes.slice(0, word.length),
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
  const slotIndexes = listKotobaAteSlotIndexes(draft.placed.length);
  return (
    [...slotIndexes.slice(start), ...slotIndexes.slice(0, start)].find(
      (index) => knownKana[index] === null && draft.placed[index] === null,
    ) ?? null
  );
}

/**
 * 最後に置いた場所から次の場所までに飛び越えた、まだ通り過ぎていない、場所まで分かった文字の場所。
 * 何も置いていない間は、言葉を頭から打つローマ字だけが、始めに並ぶ文字を通り過ぎる。
 */
function listPassableIndexes(
  draft: KotobaAteDraft,
  knownKana: KotobaAteSlots,
  source: KotobaAteKanaSource,
): number[] {
  if (
    source === "unlocatedKana" ||
    draft.selection !== null ||
    (source === "key" && draft.placedOrder.length === 0)
  ) {
    return [];
  }
  const start = getIndexAfterLastPlaced(draft);
  const cursor = findKotobaAteDraftCursor(draft, knownKana);
  // 次の場所が前へ回り込むときも、言葉の終わりまでの文字は続けて打てる。
  const end = cursor === null || cursor < start ? draft.placed.length : cursor;
  return listKotobaAteSlotIndexes(draft.placed.length)
    .slice(start, end)
    .filter(
      (index) =>
        draft.placed[index] === null && !draft.passedIndexes.includes(index),
    );
}

/** ローマ字で打つ文字を、これから何文字受けられるか。 */
export function countKotobaAteDraftRoom(
  draft: KotobaAteDraft,
  knownKana: KotobaAteSlots,
): number {
  const { selection } = draft;
  const emptyCount = readKotobaAteDraftSlots(draft, knownKana).filter(
    (kana, index) => kana === null || index === selection?.index,
  ).length;
  return emptyCount + listPassableIndexes(draft, knownKana, "romaji").length;
}

/** 打ちかけのローマ字を見せる場所。空いた場所が無ければ、続けて打てる場所まで分かった文字の場所。 */
export function findKotobaAtePendingRomajiIndex(
  draft: KotobaAteDraft,
  knownKana: KotobaAteSlots,
): number | null {
  return (
    findKotobaAteDraftCursor(draft, knownKana) ??
    listPassableIndexes(draft, knownKana, "romaji")[0] ??
    null
  );
}

export function readKotobaAteDraftSlots(
  { placed }: KotobaAteDraft,
  knownKana: KotobaAteSlots,
): KotobaAteSlots {
  return placed.map((kana, index) => kana ?? knownKana[index] ?? null);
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

function placeAtCursor(
  draft: KotobaAteDraft,
  kana: KotobaAteKana,
  knownKana: KotobaAteSlots,
): KotobaAteDraft {
  const cursor = findKotobaAteDraftCursor(draft, knownKana);
  return cursor === null
    ? draft
    : {
        placed: replacePlaced(draft, cursor, kana),
        placedOrder: [
          ...draft.placedOrder.filter((index) => index !== cursor),
          cursor,
        ],
        selection: null,
        passedIndexes: [],
      };
}

/** 通り過ぎた文字を、空いた場所へ順に置き直してから `kana` を入れる。全部は入らなければ `null`。 */
function placeWithPassedKana(
  draft: KotobaAteDraft,
  kana: KotobaAteKana,
  knownKana: KotobaAteSlots,
): KotobaAteDraft | null {
  let current: KotobaAteDraft = { ...draft, passedIndexes: [] };
  for (const index of draft.passedIndexes) {
    const next = placeAtCursor(current, knownKana[index]!, knownKana);
    if (next === current) {
      return null;
    }
    current = next;
  }
  const placed = placeKanaInKotobaAteDraft(current, kana, knownKana, "romaji");
  return placed === current ? null : placed;
}

/** 入る場所が無ければ、同じ `draft` を返す。 */
export function placeKanaInKotobaAteDraft(
  draft: KotobaAteDraft,
  kana: KotobaAteKana,
  knownKana: KotobaAteSlots,
  source: KotobaAteKanaSource,
): KotobaAteDraft {
  const [passableIndex] = listPassableIndexes(draft, knownKana, source);
  if (passableIndex !== undefined && knownKana[passableIndex] === kana) {
    return {
      ...draft,
      passedIndexes: [...draft.passedIndexes, passableIndex],
    };
  }
  // 始めに並ぶ文字を打ち切らずに別の文字へ移ったら、言葉を頭から打っていたのではなく、空いた場所へ入れる続きを打っていた。
  const continuesFromCursor =
    passableIndex !== undefined &&
    draft.placedOrder.length === 0 &&
    draft.passedIndexes.length > 0;
  return (
    (continuesFromCursor
      ? placeWithPassedKana(draft, kana, knownKana)
      : null) ?? placeAtCursor(draft, kana, knownKana)
  );
}

/** `before` に文字を1つ入れて、置かずに通り過ぎた場所。通り過ぎていなければ `null`。 */
export function findNewlyPassedKotobaAteIndex(
  before: KotobaAteDraft,
  after: KotobaAteDraft,
): number | null {
  return (
    after.passedIndexes.find(
      (index) => !before.passedIndexes.includes(index),
    ) ?? null
  );
}

/** 「消す」と、形を変える操作が効く場所。選んだ場所に置いた文字が無ければ、最後に置いた文字。 */
export function findKotobaAteEditableIndex({
  placed,
  placedOrder,
  selection,
}: KotobaAteDraft): number | null {
  return selection !== null && placed[selection.index] !== null
    ? selection.index
    : (placedOrder.at(-1) ?? null);
}

export function canEraseKotobaAteDraft(draft: KotobaAteDraft): boolean {
  return findKotobaAteEditableIndex(draft) !== null;
}

/** 消した場所には、次の文字が入る。置いた文字が無くなれば、初めの言葉に戻る。 */
export function eraseKanaInKotobaAteDraft(
  draft: KotobaAteDraft,
): KotobaAteDraft {
  const erasedIndex = findKotobaAteEditableIndex(draft);
  if (erasedIndex === null) {
    return draft.passedIndexes.length === 0
      ? draft
      : { ...draft, passedIndexes: [] };
  }
  const placedOrder = draft.placedOrder.filter(
    (index) => index !== erasedIndex,
  );
  return placedOrder.length === 0
    ? createKotobaAteDraft(draft.placed.length)
    : {
        placed: replacePlaced(draft, erasedIndex, null),
        placedOrder,
        selection: { index: erasedIndex, origin: "erased" },
        passedIndexes: [],
      };
}

/** 形を変える操作が効く文字。 */
export function getChangeableKotobaAteKana(
  draft: KotobaAteDraft,
): KotobaAteKana | null {
  const index = findKotobaAteEditableIndex(draft);
  return index === null ? null : (draft.placed[index] ?? null);
}

export function changeKanaFormInKotobaAteDraft(
  draft: KotobaAteDraft,
): KotobaAteDraft {
  const index = findKotobaAteEditableIndex(draft);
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
    passedIndexes: [],
  };
}
