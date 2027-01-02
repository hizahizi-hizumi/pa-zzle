import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  buildWadoKaichinDictionaryFile,
  parseWadoKaichinAcceptedWords,
  parseWadoKaichinKanjiReadings,
} from "@/games/wado-kaichin/problem/generation/dictionary-source";
import { readToolOptions } from "../toolkit/options";

const usage = `Usage: bun run --cwd problem-pools generate wado-kaichin [--verify]

熟語の一覧（problem/generation/accepted-words.txt）と漢字の読みの一覧（problem/generation/kanji-readings.tsv）から、
遊ぶときに引く1つのファイル（problem/dictionary.json）を作る。

  --verify  作り直さず、同梱のファイルがもとの一覧と合うかを確かめる`;

const options = readToolOptions(usage, { flags: ["verify"] });

function resolveProblemFile(name: string): string {
  return fileURLToPath(
    new URL(
      `../../frontend/src/games/wado-kaichin/problem/${name}`,
      import.meta.url,
    ),
  );
}

function readProblemFile(name: string): string {
  return readFileSync(resolveProblemFile(name), "utf8");
}

const words = parseWadoKaichinAcceptedWords(
  readProblemFile("generation/accepted-words.txt"),
);
const kanjiReadings = parseWadoKaichinKanjiReadings(
  readProblemFile("generation/kanji-readings.tsv"),
);
const dictionaryText = `${JSON.stringify(buildWadoKaichinDictionaryFile(words, kanjiReadings), null, 2)}\n`;

if (!options.has("verify")) {
  writeFileSync(resolveProblemFile("dictionary.json"), dictionaryText);
} else if (readProblemFile("dictionary.json") !== dictionaryText) {
  throw new Error("熟語と読みのファイルが、もとの一覧と合わない");
}
console.log(`熟語 ${words.length}語、漢字 ${kanjiReadings.length}字`);
