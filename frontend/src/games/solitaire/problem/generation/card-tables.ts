import {
  getSolitaireCardRank,
  getSolitaireCardSuit,
  isRedSolitaireCard,
  SOLITAIRE_CARD_COUNT,
  SOLITAIRE_KING_RANK,
  SOLITAIRE_RANK_COUNT,
  type SolitaireCard,
  solitaireSuits,
} from "@/games/solitaire/puzzle/card";

// 分析は1問に数十万の局面を調べるので、札ごとの性質を前もって表にしておく。
const cards = Array.from({ length: SOLITAIRE_CARD_COUNT }, (_, card) => card);

export const RANK: readonly number[] = cards.map(getSolitaireCardRank);
export const SUIT: readonly number[] = cards.map((card) =>
  solitaireSuits.indexOf(getSolitaireCardSuit(card)),
);
const RED: readonly boolean[] = cards.map(isRedSolitaireCard);

const stackable = new Uint8Array(SOLITAIRE_CARD_COUNT * SOLITAIRE_CARD_COUNT);
for (const card of cards) {
  for (const base of cards) {
    stackable[card * SOLITAIRE_CARD_COUNT + base] =
      RANK[base] === RANK[card]! + 1 && RED[base] !== RED[card] ? 1 : 0;
  }
}

export function canStack(card: number, base: number): boolean {
  return stackable[card * SOLITAIRE_CARD_COUNT + base] === 1;
}

export const ONTO: readonly (readonly number[])[] = cards.map((card) =>
  cards.filter((base) => canStack(card, base)),
);
export const UNDER: readonly (readonly number[])[] = cards.map((base) =>
  cards.filter((card) => canStack(card, base)),
);
export const TWIN: readonly number[] = cards.map(
  (card) =>
    cards.find(
      (other) =>
        other !== card &&
        RANK[other] === RANK[card] &&
        RED[other] === RED[card],
    ) ?? card,
);

export const KING_RANK = SOLITAIRE_KING_RANK;
export const RANKS_PER_SUIT = SOLITAIRE_RANK_COUNT;
export const COMPLETE_FOUNDATION_COUNT = SOLITAIRE_CARD_COUNT;

const POWERS: readonly number[] = cards.map((card) => 2 ** card);

/** 札の集まり。札 c を 2^c の位に置いた 52 桁の2進数を、そのまま数（倍精度で 2^53 まで正確）で持つ。 */
export type CardSet = number;

export function hasCard(set: CardSet, card: number): boolean {
  return Math.floor(set / POWERS[card]!) % 2 === 1;
}

/** `card` を含まない集まりに `card` を足す。 */
export function addCard(set: CardSet, card: number): CardSet {
  return set + POWERS[card]!;
}

/** `card` を含む集まりから `card` を除く。 */
export function removeCard(set: CardSet, card: number): CardSet {
  return set - POWERS[card]!;
}

export function cardSetOf(values: Iterable<number>): CardSet {
  let set = 0;
  for (const card of values) {
    set = addCard(set, card);
  }
  return set;
}

export function runStart(column: readonly number[]): number {
  let index = column.length - 1;
  while (index > 0 && canStack(column[index]!, column[index - 1]!)) {
    index -= 1;
  }
  return index;
}

// その札の上に乗り得る札はすべて組札にあるので、列に残す理由がない。組札から戻せる場合にも成り立つ。
export function isSafeToFoundation(
  card: number,
  foundations: readonly number[],
): boolean {
  const rank = RANK[card]!;
  const suit = SUIT[card]!;
  if (foundations[suit] !== rank - 1) {
    return false;
  }
  if (rank <= 2) {
    return true;
  }
  const [opposite1, opposite2, same] = RED[card]
    ? [0, 3, suit === 1 ? 2 : 1]
    : [1, 2, suit === 0 ? 3 : 0];
  return (
    foundations[opposite1]! >= rank - 1 &&
    foundations[opposite2]! >= rank - 1 &&
    foundations[same]! >= rank - 2
  );
}

export function countFoundationCards(foundations: readonly number[]): number {
  return foundations[0]! + foundations[1]! + foundations[2]! + foundations[3]!;
}

const CARD_CHARACTERS = Array.from({ length: 52 }, (_, card) =>
  String.fromCharCode(card + 65),
);

// 札番号順と文字列の辞書順が一致する。局面ごとの中間配列を避ける。
export function encodeCards(column: readonly SolitaireCard[]): string {
  let code = "";
  for (let index = 0; index < column.length; index += 1) {
    code += CARD_CHARACTERS[column[index]!]!;
  }
  return code;
}

// encodeCardsの文字列比較と同じ順になることが鍵の正規化の前提。
function isColumnBefore(
  left: readonly number[],
  right: readonly number[],
): boolean {
  const length = Math.min(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    if (left[index] !== right[index]) {
      return left[index]! < right[index]!;
    }
  }
  return left.length < right.length;
}

const keyCodes = new Uint16Array(52 + 6 + 4);

/** 列の区切りの字。札の字（65〜116）と重ならない。 */
const COLUMN_SEPARATOR_CODE = 124;

// 列の置換で同じ局面を同一視でき、山札の中身も残りの札から決まる。局面ごとの中間文字列を避ける。
export function createColumnsKey(
  tab: readonly (readonly number[])[],
  foundations: readonly number[],
): string {
  const order: (readonly number[])[] = [];
  for (const column of tab) {
    let index = order.length - 1;
    while (index >= 0 && isColumnBefore(column, order[index]!)) {
      order[index + 1] = order[index]!;
      index -= 1;
    }
    order[index + 1] = column;
  }
  let length = 0;
  order.forEach((column, columnIndex) => {
    if (columnIndex > 0) {
      keyCodes[length] = COLUMN_SEPARATOR_CODE;
      length += 1;
    }
    for (const card of column) {
      keyCodes[length] = card + 65;
      length += 1;
    }
  });
  for (let suit = 0; suit < 4; suit += 1) {
    keyCodes[length] = foundations[suit]! + 65;
    length += 1;
  }
  return String.fromCharCode.apply(
    null,
    keyCodes.subarray(0, length) as unknown as number[],
  );
}
