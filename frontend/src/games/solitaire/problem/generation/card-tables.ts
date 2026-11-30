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

/** 列の札を1文字ずつにした文字列。文字の順は札の番号の順なので、文字列の大小は札の並びの大小と同じ。 */
export function encodeCards(column: readonly SolitaireCard[]): string {
  return String.fromCharCode(...column.map((card) => card + 65));
}

/** 列を並べ替えて同じになる局面を同じとみなす鍵。列の並びと組札で決まる（山札の中身は列と組札から決まる）。 */
export function createColumnsKey(
  tab: readonly (readonly number[])[],
  foundations: readonly number[],
): string {
  return `${tab.map(encodeCards).sort().join("|")}/${foundations.join(",")}`;
}
