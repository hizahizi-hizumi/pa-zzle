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

/**
 * 難易度の分析で使う札の表と、札の集まり。分析は1問に数十万の局面を調べるので、札ごとの性質を前もって表にしておく。
 * 札の集まりは、札 c を 2^c の位に置いた 52 桁の2進数を、そのまま数（倍精度で 2^53 まで正確）で持つ。
 */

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

/** 列で `card` を `base` の上に重ねられる（数が1つ小さく、色が違う）。 */
export function canStack(card: number, base: number): boolean {
  return stackable[card * SOLITAIRE_CARD_COUNT + base] === 1;
}

/** 札ごとの、その札を乗せられる札（数が1つ大きく色の違う2枚）。 */
export const ONTO: readonly (readonly number[])[] = cards.map((card) =>
  cards.filter((base) => canStack(card, base)),
);
/** 札ごとの、その札の上に乗せられる札。 */
export const UNDER: readonly (readonly number[])[] = cards.map((base) =>
  cards.filter((card) => canStack(card, base)),
);
/** 札ごとの、同じ数・同じ色のもう1枚。 */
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

/** 列の一番上から続く並び（赤黒交互・降順）の始まりの位置。 */
export function runStart(column: readonly number[]): number {
  let index = column.length - 1;
  while (index > 0 && canStack(column[index]!, column[index - 1]!)) {
    index -= 1;
  }
  return index;
}

/**
 * 組札へ運んでも解ける見込みを失わない札（列へ戻す手があっても成り立つ条件）。
 * 数が2以下か、反対の色の2マークの組札がその1つ下まで、同じ色のもう1マークが2つ下まで進んでいる札。
 * このとき、その札の上に乗り得る札はすべて組札にあり、列に残す理由が無い。
 */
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

/** 札ごとの1文字（札の番号 + 65 の字）。 */
const CARD_CHARACTERS = Array.from({ length: 52 }, (_, card) =>
  String.fromCharCode(card + 65),
);

/**
 * 列の札を1文字ずつにした文字列。文字の順は札の番号の順なので、文字列の大小は札の並びの大小と同じ。
 * 読むモデルと素朴な解き方の網は局面ごとに鍵を作るので、配列を作らずに文字を足していく。
 */
export function encodeCards(column: readonly SolitaireCard[]): string {
  let code = "";
  for (let index = 0; index < column.length; index += 1) {
    code += CARD_CHARACTERS[column[index]!]!;
  }
  return code;
}

/** 列 `left` が列 `right` より前に並ぶか。札の番号を奥から順に比べ、短い方が先に尽きれば前（`encodeCards` の文字列の大小と同じ）。 */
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

/** 鍵の字を並べる場所（52枚・列の区切り6つ・組札4つ）。 */
const keyCodes = new Uint16Array(52 + 6 + 4);

/** 列の区切りの字。札の字（65〜116）と重ならない。 */
const COLUMN_SEPARATOR_CODE = 124;

/**
 * 列を並べ替えて同じになる局面を同じとみなす鍵。列の並びと組札で決まる（山札の中身は列と組札から決まる）。
 * 列を札の並びの小さい順に並べて札を1字ずつ区切りの字でつなぎ、組札の枚数を1字ずつ足す。
 * 読むモデルは局面ごとに鍵を作るので、列ごとの文字列を作らずに1つの文字列にする。
 */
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
