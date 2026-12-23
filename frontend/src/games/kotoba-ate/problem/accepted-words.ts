import {
  type KotobaAteKana,
  kotobaAteKanaList,
} from "@/games/kotoba-ate/puzzle/kana";
import {
  KOTOBA_ATE_WORD_LENGTH,
  type KotobaAteWord,
} from "@/games/kotoba-ate/puzzle/word";

// 配信で圧縮される文字のファイルのまま1字1バイトにするため、かなを ASCII の印字文字へ並び順に割り当てる。
const FIRST_CODE = "!".charCodeAt(0);

const letterByKana: ReadonlyMap<KotobaAteKana, string> = new Map(
  kotobaAteKanaList.map((kana, index) => [
    kana,
    String.fromCharCode(FIRST_CODE + index),
  ]),
);

export function encodeKotobaAteAcceptedWords(
  words: readonly KotobaAteWord[],
): string {
  return words
    .toSorted()
    .map((word) =>
      Array.from(word, (kana) => {
        const letter = letterByKana.get(kana);
        if (letter === undefined) {
          throw new RangeError(`Unsupported kana in ${word}`);
        }
        return letter;
      }).join(""),
    )
    .join("");
}

export function decodeKotobaAteAcceptedWords(
  text: string,
): ReadonlySet<KotobaAteWord> {
  if (text === "" || text.length % KOTOBA_ATE_WORD_LENGTH !== 0) {
    throw new RangeError("Kotoba-ate accepted words have a broken length");
  }
  const words = new Set<KotobaAteWord>();
  for (let start = 0; start < text.length; start += KOTOBA_ATE_WORD_LENGTH) {
    let word = "";
    for (let offset = 0; offset < KOTOBA_ATE_WORD_LENGTH; offset += 1) {
      const kana =
        kotobaAteKanaList[text.charCodeAt(start + offset) - FIRST_CODE];
      if (kana === undefined) {
        throw new RangeError("Kotoba-ate accepted words have a broken letter");
      }
      word += kana;
    }
    words.add(word);
  }
  return words;
}
