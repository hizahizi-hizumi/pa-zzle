export type WadoKaichinDictionary = {
  isWord: (firstKanji: string, secondKanji: string) => boolean;
  /** 読みの全部が一致する漢字を、いつも同じ順で返す。 */
  listKanjiByReading: (reading: string) => readonly string[];
};

export type WadoKaichinDictionaryFile = {
  /** 1字目の漢字と、その後に続く漢字を並べた文字列。 */
  words: readonly string[];
  /** ひらがなの読みと、その読みの漢字を並べた文字列。 */
  readings: readonly string[];
};

const readingLinePattern = /^([ぁ-ん]+)(\p{Script=Han}+)$/u;

function splitReadingLine(line: string): readonly [string, readonly string[]] {
  const [, reading, kanji] = readingLinePattern.exec(line) ?? [];
  if (reading === undefined || kanji === undefined) {
    throw new RangeError(`Invalid Wado Kaichin reading: ${line}`);
  }
  return [reading, [...kanji]];
}

export function createWadoKaichinDictionary({
  words,
  readings,
}: WadoKaichinDictionaryFile): WadoKaichinDictionary {
  const followersByFirst = new Map(
    words.map((line) => {
      const [first = "", ...followers] = line;
      return [first, new Set(followers)] as const;
    }),
  );
  const kanjiByReading = new Map(readings.map(splitReadingLine));
  return {
    isWord(firstKanji, secondKanji) {
      return followersByFirst.get(firstKanji)?.has(secondKanji) ?? false;
    },
    listKanjiByReading(reading) {
      return kanjiByReading.get(reading) ?? [];
    },
  };
}
