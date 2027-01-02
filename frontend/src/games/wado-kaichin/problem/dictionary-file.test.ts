import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dictionaryJson from "@/games/wado-kaichin/problem/dictionary.json";
import { wadoKaichinDictionaryFile } from "@/games/wado-kaichin/problem/dictionary-file";
import {
  parseWadoKaichinAcceptedWords,
  parseWadoKaichinKanjiReadings,
} from "@/games/wado-kaichin/problem/generation/dictionary-source";
import { WADO_KAICHIN_READING_MAX_LENGTH } from "@/games/wado-kaichin/puzzle/reading-draft";

function readSource(name: string): string {
  // Vite は `new URL(..., import.meta.url)` を配信用の URL へ書き換えるので、ファイルのパスから求める。
  return readFileSync(
    path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "generation",
      name,
    ),
    "utf8",
  );
}

describe("wadoKaichinDictionaryFile", () => {
  wadoKaichinDictionaryFile.store(dictionaryJson);
  const dictionary = wadoKaichinDictionaryFile.get();
  const words = parseWadoKaichinAcceptedWords(readSource("accepted-words.txt"));
  const kanjiReadings = parseWadoKaichinKanjiReadings(
    readSource("kanji-readings.tsv"),
  );
  const allKanji = kanjiReadings.map(({ kanji }) => kanji);

  test("常用漢字2字の組のうち、もとの一覧にある熟語だけを認めること", () => {
    const accepted = allKanji.flatMap((first) =>
      allKanji
        .filter((second) => dictionary.isWord(first, second))
        .map((second) => first + second),
    );

    expect(accepted.toSorted()).toEqual(words);
  });

  test("どの漢字も、もとの一覧にあるどの読みからも引けること", () => {
    const missing = kanjiReadings.flatMap(({ kanji, readings }) =>
      readings.filter(
        (reading) => !dictionary.listKanjiByReading(reading).includes(kanji),
      ),
    );

    expect(missing).toEqual([]);
  });

  test("いちばん長い読みを、打てる長さに収めること", () => {
    const longest = Math.max(
      ...kanjiReadings.flatMap(({ readings }) =>
        readings.map(({ length }) => length),
      ),
    );

    expect(longest).toBe(WADO_KAICHIN_READING_MAX_LENGTH);
  });
});
