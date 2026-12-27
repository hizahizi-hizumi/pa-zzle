// プレイ記録 JSON（ゲームのホームの「成績」でコピーしたもの）をまとめ、再校正の手順1の機械的な部分を行う。
// 使い方: bun collect-play-records.ts <ゲーム ID> <JSON ファイルか、JSON を置いたディレクトリ> <出力 JSON のパス>
// - gameId で絞り、recordId の重複を除く
// - payload.problemIdentity が同じ記録を startedAt の順に並べ、playIndex（0 が初回）を付ける
// - レベル（payload.difficulty）× payloadVersion ごとの初回・再プレイの件数を標準出力に出す
// 判定モデル版・生成器の版・採点版はゲームごとに payload の項目が違うので、ここでは分けない。
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

type CopiedRecord = {
  gameId: string;
  recordId: string;
  startedAt: string;
  completedAt: string;
  payloadVersion: number;
  payload: Record<string, unknown>;
};

const [gameId, inputPath, outputPath] = process.argv.slice(2);
if (!gameId || !inputPath || !outputPath) {
  console.error(
    "usage: bun collect-play-records.ts <gameId> <json-or-dir> <output.json>",
  );
  process.exit(2);
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.keys(value as Record<string, unknown>)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`,
      );
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}

const files = statSync(inputPath).isDirectory()
  ? readdirSync(inputPath)
      .filter((name) => name.endsWith(".json"))
      .sort()
      .map((name) => join(inputPath, name))
      // 出力を同じディレクトリに置いて流し直しても、前の出力を記録として読まない。
      .filter((file) => resolve(file) !== resolve(outputPath))
  : [inputPath];

const unreadable: string[] = [];
let otherGame = 0;
let duplicate = 0;
const byId = new Map<string, CopiedRecord & { source: string }>();

for (const file of files) {
  let records: CopiedRecord[];
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    if (!Array.isArray(parsed?.records)) throw new Error("records がない");
    records = parsed.records;
  } catch (error) {
    unreadable.push(`${basename(file)}: ${(error as Error).message}`);
    continue;
  }
  for (const record of records) {
    if (record.gameId !== gameId) {
      otherGame += 1;
      continue;
    }
    if (byId.has(record.recordId)) {
      duplicate += 1;
      continue;
    }
    byId.set(record.recordId, { ...record, source: basename(file) });
  }
}

const sorted = [...byId.values()].sort((a, b) =>
  a.startedAt === b.startedAt
    ? a.recordId.localeCompare(b.recordId)
    : a.startedAt.localeCompare(b.startedAt),
);
const playCounts = new Map<string, number>();
const output = sorted.map((record) => {
  const identityKey = stableStringify(record.payload.problemIdentity);
  const playIndex = playCounts.get(identityKey) ?? 0;
  playCounts.set(identityKey, playIndex + 1);
  return {
    recordId: record.recordId,
    source: record.source,
    startedAt: record.startedAt,
    completedAt: record.completedAt,
    payloadVersion: record.payloadVersion,
    difficulty: record.payload.difficulty,
    identityKey,
    playIndex,
    payload: record.payload,
  };
});
writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);

const table = new Map<string, { first: number; replay: number }>();
for (const record of output) {
  const key = `${String(record.difficulty)}\tv${record.payloadVersion}`;
  const row = table.get(key) ?? { first: 0, replay: 0 };
  if (record.playIndex === 0) row.first += 1;
  else row.replay += 1;
  table.set(key, row);
}

console.log(`files: ${files.length}, records(${gameId}): ${output.length}`);
console.log(`excluded: other gameId ${otherGame}, duplicate recordId ${duplicate}`);
for (const line of unreadable) console.log(`unreadable: ${line}`);
if (output.length > 0) {
  console.log(
    `period: ${output[0].startedAt} .. ${output[output.length - 1].startedAt}`,
  );
}
console.log("difficulty\tpayloadVersion\tfirst\treplay");
for (const [key, row] of [...table.entries()].sort()) {
  console.log(`${key}\t${row.first}\t${row.replay}`);
}
console.log(`output: ${outputPath}`);
