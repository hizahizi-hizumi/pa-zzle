import {
  appendFileSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from "node:fs";

function parseLines<T>(text: string): T[] {
  return text
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T);
}

function formatLines(records: readonly unknown[]): string {
  return records.map((record) => `${JSON.stringify(record)}\n`).join("");
}

export function readJsonLines<T>(path: string): T[] {
  return parseLines(readFileSync(path, "utf8"));
}

export function writeJsonLines(
  path: string,
  records: readonly unknown[],
): void {
  writeFileSync(path, formatLines(records));
}

export function appendJsonLines(
  path: string,
  records: readonly unknown[],
): void {
  appendFileSync(path, formatLines(records));
}

function dropIncompleteLine(text: string): string {
  return text.slice(0, text.lastIndexOf("\n") + 1);
}

/** 書き足しながら使う途中経過を、ファイルを変えずに読む。無ければ空。書いている途中の最後の行は読まない。 */
export function readJsonLinesInProgress<T>(path: string): T[] {
  return existsSync(path)
    ? parseLines(dropIncompleteLine(readFileSync(path, "utf8")))
    : [];
}

/**
 * 書き足しながら使う途中経過を、続きから使うために読む。無ければ空。
 * 書いている途中で止められた最後の行は、次の記録がつながらないようファイルから消し、読まなかったことにする。
 */
export function resumeJsonLines<T>(path: string): T[] {
  if (!existsSync(path)) {
    return [];
  }
  const text = readFileSync(path, "utf8");
  const complete = dropIncompleteLine(text);
  if (complete.length < text.length) {
    writeFileSync(path, complete);
  }
  return parseLines(complete);
}

/** 並べて調べた順の記録を番号の順にし、0 から途切れずに続く所までを返す。同じ番号は後のものを使う。 */
export function takeContiguous<T>(
  records: Iterable<T>,
  indexOf: (record: T) => number,
): T[] {
  const byIndex = new Map(
    Array.from(records, (record) => [indexOf(record), record]),
  );
  const contiguous: T[] = [];
  while (byIndex.has(contiguous.length)) {
    contiguous.push(byIndex.get(contiguous.length)!);
  }
  return contiguous;
}
