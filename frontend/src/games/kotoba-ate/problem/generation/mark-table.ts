import { kotobaAteKanaList } from "@/games/kotoba-ate/puzzle/kana";
import {
  KOTOBA_ATE_WORD_LENGTH,
  type KotobaAteWord,
} from "@/games/kotoba-ate/puzzle/word";

const MARK_KIND_COUNT = 3;

/** 印の付き方の総数。印の付き方は、左の文字から 入っていない0・場所が違う1・場所も合う2 と読む3進数で表す。 */
export const KOTOBA_ATE_MARK_PATTERN_COUNT =
  MARK_KIND_COUNT ** KOTOBA_ATE_WORD_LENGTH;

/** 言葉の一覧の、どの2語についても印の付き方を引ける表。言葉は一覧の中の番号で表す。 */
export type KotobaAteMarkTable = {
  words: readonly KotobaAteWord[];
  indexByWord: ReadonlyMap<KotobaAteWord, number>;
  /** `guess * words.length + answer` の位置に、`guess` を入れて `answer` が答えのときの印の付き方を持つ。 */
  patterns: Uint8Array;
};

const kanaCodes: ReadonlyMap<string, number> = new Map(
  kotobaAteKanaList.map((kana, index) => [kana, index]),
);

function toKanaCodes(words: readonly KotobaAteWord[]): Uint8Array {
  return Uint8Array.from(
    words.flatMap((word) => [...word].map((kana) => kanaCodes.get(kana)!)),
  );
}

function getMarkPattern(
  codes: Uint8Array,
  guess: number,
  answer: number,
): number {
  const guessStart = guess * KOTOBA_ATE_WORD_LENGTH;
  const answerStart = answer * KOTOBA_ATE_WORD_LENGTH;
  let matchedPositions = 0;
  for (let index = 0; index < KOTOBA_ATE_WORD_LENGTH; index += 1) {
    if (codes[guessStart + index] === codes[answerStart + index]) {
      matchedPositions |= 1 << index;
    }
  }
  const exactPositions = matchedPositions;
  let pattern = 0;
  for (let index = 0; index < KOTOBA_ATE_WORD_LENGTH; index += 1) {
    let mark = 0;
    if (exactPositions & (1 << index)) {
      mark = 2;
    } else {
      for (let other = 0; other < KOTOBA_ATE_WORD_LENGTH; other += 1) {
        if (
          !(matchedPositions & (1 << other)) &&
          codes[guessStart + index] === codes[answerStart + other]
        ) {
          matchedPositions |= 1 << other;
          mark = 1;
          break;
        }
      }
    }
    pattern = pattern * MARK_KIND_COUNT + mark;
  }
  return pattern;
}

export function createKotobaAteMarkTable(
  words: readonly KotobaAteWord[],
): KotobaAteMarkTable {
  const codes = toKanaCodes(words);
  const patterns = new Uint8Array(words.length ** 2);
  for (let guess = 0; guess < words.length; guess += 1) {
    for (let answer = 0; answer < words.length; answer += 1) {
      patterns[guess * words.length + answer] = getMarkPattern(
        codes,
        guess,
        answer,
      );
    }
  }
  return {
    words,
    indexByWord: new Map(words.map((word, index) => [word, index])),
    patterns,
  };
}

/** 言葉を入れて付いた印に、`answer` と同じく合う言葉。 */
export function listKotobaAteMatchingWords(
  { words, patterns }: KotobaAteMarkTable,
  candidates: readonly number[],
  guess: number,
  answer: number,
): number[] {
  const start = guess * words.length;
  const pattern = patterns[start + answer];
  return candidates.filter(
    (candidate) => patterns[start + candidate] === pattern,
  );
}
