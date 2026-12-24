import {
  isKotobaAteWord,
  type KotobaAteWord,
  type KotobaAteWordLength,
} from "@/games/kotoba-ate/puzzle/word";

export type KotobaAteAnswerWord = {
  word: KotobaAteWord;
  spelling: string;
};

/** 1行に1語、読みと表記をタブで区切り、読みの文字コード順に並べた一覧を読む。 */
export function parseKotobaAteAnswerWords(
  text: string,
  wordLength: KotobaAteWordLength,
): KotobaAteAnswerWord[] {
  const answerWords = text
    .trimEnd()
    .split("\n")
    .map((line) => {
      const [word, spelling, ...rest] = line.split("\t");
      if (
        !isKotobaAteWord(word) ||
        word.length !== wordLength ||
        !spelling ||
        rest.length > 0
      ) {
        throw new RangeError(`Invalid Kotoba-ate answer word: ${line}`);
      }
      return { word, spelling };
    });
  answerWords.forEach(({ word }, index) => {
    if (index > 0 && answerWords[index - 1]!.word >= word) {
      throw new RangeError(`Kotoba-ate answer words are out of order: ${word}`);
    }
  });
  return answerWords;
}
