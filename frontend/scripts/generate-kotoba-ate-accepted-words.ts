// ことば当てで入れられる言葉のデータを作る。
//
// 使い方: bun run generate:kotoba-ate-accepted-words <SudachiDict の語彙の CSV>...
//   CSV は SudachiDict（版 20260428）の small_lex.csv と core_lex.csv。
//   https://sudachi.s3.ap-northeast-1.amazonaws.com/sudachidict-raw/20260428/
import { createReadStream, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { gzipSync } from "node:zlib";
import {
  decodeKotobaAteAcceptedWords,
  encodeKotobaAteAcceptedWords,
} from "@/games/kotoba-ate/problem/accepted-words";
import { isKotobaAteWord } from "@/games/kotoba-ate/puzzle/word";
import { kotobaAtePlaceNames } from "./kotoba-ate-place-names";

const outputPath = fileURLToPath(
  new URL(
    "../src/games/kotoba-ate/problem/accepted-words.txt",
    import.meta.url,
  ),
);

const columns = {
  partOfSpeech: 5,
  subcategory: 6,
  conjugationForm: 10,
  reading: 11,
} as const;

const acceptedPartsOfSpeech: ReadonlySet<string> = new Set([
  "名詞",
  "動詞",
  "形容詞",
  "形状詞",
  "副詞",
  "感動詞",
]);
const conjugatedPartsOfSpeech: ReadonlySet<string> = new Set([
  "動詞",
  "形容詞",
]);
const excludedSubcategories: ReadonlySet<string> = new Set([
  "固有名詞",
  "数詞",
]);

/** 活用する語は言い切る形で受ける。動詞は、「盛り上げ」のように名詞としても使う形も受ける。 */
function isAcceptedConjugation(
  partOfSpeech: string,
  subcategory: string,
  conjugationForm: string,
): boolean {
  return (
    conjugationForm.startsWith("終止形-一般") ||
    (partOfSpeech === "動詞" &&
      subcategory === "一般" &&
      conjugationForm === "連用形-一般")
  );
}

function parseCsvLine(line: string): string[] {
  return line.includes('"')
    ? Array.from(
        line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g),
        ([, quoted, plain]) => quoted?.replaceAll('""', '"') ?? plain ?? "",
      )
    : line.split(",");
}

function toHiragana(text: string): string {
  return text.replace(/[ァ-ヶ]/g, (kana) =>
    String.fromCharCode(kana.charCodeAt(0) - 0x60),
  );
}

function readAcceptedWord(line: string): string | null {
  const fields = parseCsvLine(line);
  const partOfSpeech = fields[columns.partOfSpeech] ?? "";
  const subcategory = fields[columns.subcategory] ?? "";
  if (
    !acceptedPartsOfSpeech.has(partOfSpeech) ||
    excludedSubcategories.has(subcategory) ||
    (conjugatedPartsOfSpeech.has(partOfSpeech) &&
      !isAcceptedConjugation(
        partOfSpeech,
        subcategory,
        fields[columns.conjugationForm] ?? "",
      ))
  ) {
    return null;
  }
  const word = toHiragana(fields[columns.reading] ?? "");
  return isKotobaAteWord(word) ? word : null;
}

const { positionals: csvPaths } = parseArgs({ allowPositionals: true });
if (csvPaths.length === 0) {
  throw new Error("SudachiDict の CSV のパスを渡す");
}

const words = new Set(kotobaAtePlaceNames.filter(isKotobaAteWord));
const placeNameCount = words.size;
for (const csvPath of csvPaths) {
  for await (const line of createInterface({
    input: createReadStream(csvPath, "utf8"),
  })) {
    const word = readAcceptedWord(line);
    if (word !== null) {
      words.add(word);
    }
  }
}

const text = encodeKotobaAteAcceptedWords([...words]);
if (decodeKotobaAteAcceptedWords(text).size !== words.size) {
  throw new Error("書き出すデータから同じ言葉を読み戻せない");
}
writeFileSync(outputPath, text);
console.log(
  `${words.size}語（うち地名の一覧 ${placeNameCount}語）、${text.length}バイト、gzip ${gzipSync(text).length}バイト`,
);
