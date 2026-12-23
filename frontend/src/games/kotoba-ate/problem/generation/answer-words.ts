import {
  isKotobaAteWord,
  type KotobaAteWord,
} from "@/games/kotoba-ate/puzzle/word";

export type KotobaAteAnswerWord = {
  word: KotobaAteWord;
  spelling: string;
};

const COLUMN_SEPARATOR = "\t";

/** 1行に1語、読みと表記を並べる。並びは読みの文字コード順で、解き方のモデルが同点の言葉から選ぶ順になる。 */
export function formatKotobaAteAnswerWords(
  answerWords: readonly KotobaAteAnswerWord[],
): string {
  return answerWords
    .map(({ word, spelling }) => `${word}${COLUMN_SEPARATOR}${spelling}\n`)
    .toSorted()
    .join("");
}

export function parseKotobaAteAnswerWords(text: string): KotobaAteAnswerWord[] {
  const answerWords = text
    .trimEnd()
    .split("\n")
    .map((line) => {
      const [word, spelling, ...rest] = line.split(COLUMN_SEPARATOR);
      if (!isKotobaAteWord(word) || !spelling || rest.length > 0) {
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
