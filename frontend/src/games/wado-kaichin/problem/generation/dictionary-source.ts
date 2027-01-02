import { isKana } from "@/games/kana";
import type { WadoKaichinDictionaryFile } from "@/games/wado-kaichin/puzzle/dictionary";

/** 1行に1語、2字の熟語を文字コード順に並べた一覧を読む。 */
export function parseWadoKaichinAcceptedWords(text: string): string[] {
  const words = text.trimEnd().split("\n");
  words.forEach((word, index) => {
    const [first, second, ...rest] = word;
    if (second === undefined || first === second || rest.length > 0) {
      throw new RangeError(`Invalid Wado Kaichin word: ${word}`);
    }
    if (index > 0 && words[index - 1]! >= word) {
      throw new RangeError(`Wado Kaichin words are out of order: ${word}`);
    }
  });
  return words;
}

export type WadoKaichinKanjiReadings = {
  kanji: string;
  readings: readonly string[];
};

/** 1行に1字、漢字・習う学年・1字での読み・送りがな付きの読みをタブで区切り、学年順に並べた一覧を読む。 */
export function parseWadoKaichinKanjiReadings(
  text: string,
): WadoKaichinKanjiReadings[] {
  let previousGrade = 0;
  return text
    .trimEnd()
    .split("\n")
    .map((line) => {
      const [kanji = "", grade, single = "", withOkurigana = ""] =
        line.split("\t");
      const readings = [single, withOkurigana]
        .flatMap((column) => column.split("・"))
        .filter((reading) => reading !== "");
      if (
        [...kanji].length !== 1 ||
        readings.length === 0 ||
        ![...readings.join("")].every(isKana)
      ) {
        throw new RangeError(`Invalid Wado Kaichin kanji readings: ${line}`);
      }
      if (!(Number(grade) >= previousGrade)) {
        throw new RangeError(
          `Wado Kaichin kanji readings are out of order: ${line}`,
        );
      }
      previousGrade = Number(grade);
      return { kanji, readings };
    });
}

/** 読みごとの漢字の並びは、渡した漢字の順になる。 */
export function buildWadoKaichinDictionaryFile(
  words: readonly string[],
  kanjiReadings: readonly WadoKaichinKanjiReadings[],
): WadoKaichinDictionaryFile {
  const kanjiByReading = new Map<string, string>();
  for (const { kanji, readings } of kanjiReadings) {
    for (const reading of new Set(readings)) {
      kanjiByReading.set(reading, (kanjiByReading.get(reading) ?? "") + kanji);
    }
  }
  return {
    words: [...Map.groupBy(words, ([first]) => first)].map(
      ([first, group]) =>
        `${first}${group.map(([, second]) => second).join("")}`,
    ),
    readings: [...kanjiByReading].map(([reading, kanji]) => reading + kanji),
  };
}
