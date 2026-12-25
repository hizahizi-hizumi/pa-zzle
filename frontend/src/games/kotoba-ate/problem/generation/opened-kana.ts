import {
  isInKotobaAteOpenedPlace,
  type KotobaAteOpenedPlace,
} from "@/games/kotoba-ate/difficulty";
import { listKotobaAteSlotIndexes } from "@/games/kotoba-ate/puzzle/draft";
import {
  getKotobaAteKanaForms,
  type KotobaAteKana,
} from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";

/** 形を変えずに入る、「ー」でない文字か。 */
function isOpenableKana(kana: KotobaAteKana): boolean {
  return kana !== "ー" && getKotobaAteKanaForms(kana)[0] === kana;
}

export function listOpenableKotobaAteIndexes(
  answer: KotobaAteWord,
  openedPlace: KotobaAteOpenedPlace,
): number[] {
  return listKotobaAteSlotIndexes(answer.length).filter(
    (openedIndex) =>
      isInKotobaAteOpenedPlace({ answer, openedIndex }, openedPlace) &&
      isOpenableKana(answer[openedIndex]!),
  );
}

function countWordsSharingKana(
  words: readonly KotobaAteWord[],
  answer: KotobaAteWord,
  index: number,
): number {
  return words.filter((word) => word[index] === answer[index]).length;
}

/** 開けられる場所を、同じ場所に同じ文字を持つ言葉の数が、一覧の中央値に近い順に並べる関数を作る。 */
export function createKotobaAteOpenedIndexRanking(
  words: readonly KotobaAteWord[],
  openedPlace: KotobaAteOpenedPlace,
): (answer: KotobaAteWord) => number[] {
  const counts = words
    .flatMap((word) =>
      listOpenableKotobaAteIndexes(word, openedPlace).map((index) =>
        countWordsSharingKana(words, word, index),
      ),
    )
    .toSorted((left, right) => left - right);
  const median = counts[Math.floor(counts.length / 2)] ?? 0;
  return (answer) => {
    function measureDistance(index: number): number {
      return Math.abs(countWordsSharingKana(words, answer, index) - median);
    }
    return listOpenableKotobaAteIndexes(answer, openedPlace).toSorted(
      (left, right) => measureDistance(left) - measureDistance(right),
    );
  };
}
