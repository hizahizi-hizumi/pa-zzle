import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import {
  assessNumberPyramidDifficulty,
  NUMBER_PYRAMID_DIFFICULTY_MODEL_VERSION,
  type NumberPyramidDifficulty,
} from "@/games/number-pyramid/difficulty";
import {
  analyzeNumberPyramidReading,
  measureNumberPyramidWorkload,
} from "@/games/number-pyramid/problem/difficulty-analysis";
import { stackNumberPyramidBase } from "@/games/number-pyramid/problem/generation/answer-index";
import {
  generateNumberPyramidCandidate,
  type NumberPyramidCandidate,
  type NumberPyramidCandidateKey,
  showNumberPyramidClues,
} from "@/games/number-pyramid/problem/generation/candidate";
import { listNumberPyramidAnswers } from "@/games/number-pyramid/problem/generation/solver";
import {
  encodeNumberPyramidCandidate,
  getNumberPyramidSymmetryKey,
} from "@/games/number-pyramid/problem/generation/symmetry";
import {
  NUMBER_PYRAMID_GENERATOR_VERSION,
  type NumberPyramidBaseSize,
} from "@/games/number-pyramid/problem/problem";
import {
  listNumberPyramidPoolEntries,
  type NumberPyramidProblemPoolEntry,
  toNumberPyramidPooledProblem,
  toNumberPyramidPoolIdentity,
} from "@/games/number-pyramid/problem/problem-pool";
import { canSelectNumberPyramidProblemById } from "@/games/number-pyramid/problem-selection";
import type { NumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import { appendJsonLines, resumeJsonLines } from "../toolkit/jsonl";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import { nearestQuantile, sortAscending } from "../toolkit/statistics";
import { defineWorkers, isWorkerProcess } from "../toolkit/workers";

const defaultJobCount = 1;
const candidatesPerBatch = 64;
const levelIds = difficultyLevels.map(({ id }) => id);

const usage = `Usage: bun run --cwd problem-pools generate number-pyramid [options]

レベルと下の段のマスの数ごとに、候補を番号順に作り、そのレベルに分類され、左右の裏返しを含めてほかと重ならない問題を、
決めた件数まで採る。レベルの中は、大きさごとに番号順を保ち、件数の比で均等に混ぜる。

Options:
  --jobs <n>      候補を作る・問題を確かめる子プロセスの数。結果は数に依らない (default: ${defaultJobCount})
  --cache <file>  調べた候補の記録（1候補1行の JSON）。あれば読み、無い候補だけを調べて書き足すので、
                  途中で止めても同じコマンドで続きから作れる
  --out <file>    書き出す問題集 (default: 同梱の problem-pool.json)
  --verify        生成せず、同梱の問題集の全問を、見えている数だけから解き直して答えが1つか数え、分類と作業の量を
                  測り直す。件数・並び・重なりは、問題集の全問の組から数え直す`;

const options = readToolOptions(usage, {
  values: ["jobs", "cache", "out"],
  flags: ["verify"],
});

const defaultOutputPath = new URL(
  "../../frontend/src/games/number-pyramid/problem/problem-pool.json",
  import.meta.url,
);

/** 下の段のマスの数ごとの件数。 */
const levelQuotas = {
  "1": { 4: 20, 5: 20 },
  "2": { 5: 40 },
  "3": { 5: 40 },
  "4": { 5: 8, 6: 32 },
  "5": { 6: 40 },
} as const satisfies Record<
  NumberPyramidDifficulty,
  Partial<Record<NumberPyramidBaseSize, number>>
>;

type SizeQuota = { baseSize: NumberPyramidBaseSize; count: number };

function listQuotas(level: NumberPyramidDifficulty): SizeQuota[] {
  return Object.entries(levelQuotas[level]).map(([baseSize, count]) => ({
    baseSize: Number(baseSize) as NumberPyramidBaseSize,
    count,
  }));
}

/** 作り方か分類が変われば、古い記録を使わない。 */
const recordVersion = `${NUMBER_PYRAMID_GENERATOR_VERSION}/${NUMBER_PYRAMID_DIFFICULTY_MODEL_VERSION}`;

type CandidateRecord = {
  version: string;
  key: NumberPyramidCandidateKey;
  /** 狙ったレベルに届かなかったら `null`。 */
  candidate: NumberPyramidCandidate | null;
  milliseconds: number;
};

function examineCandidate(key: NumberPyramidCandidateKey): CandidateRecord {
  const startedAt = performance.now();
  return {
    version: recordVersion,
    key,
    candidate: generateNumberPyramidCandidate(key),
    milliseconds: performance.now() - startedAt,
  };
}

function toEntry(
  encodedProblem: string,
  clues: NumberPyramidBoard,
): NumberPyramidProblemPoolEntry {
  const analysis = analyzeNumberPyramidReading(clues);
  if (analysis.status !== "analyzed") {
    throw new Error(`${encodedProblem} cannot be read`);
  }
  const { readingCount, sumCount, enteredCellCount, keyPressCount } =
    measureNumberPyramidWorkload(clues, analysis.reading);
  return [
    encodedProblem,
    readingCount,
    sumCount,
    enteredCellCount,
    keyPressCount,
  ];
}

function createEntry(
  candidate: NumberPyramidCandidate,
): NumberPyramidProblemPoolEntry {
  const { baseValues, clueCellIndices } = candidate;
  return toEntry(
    encodeNumberPyramidCandidate(candidate),
    showNumberPyramidClues(
      {
        baseSize: baseValues.length,
        cells: stackNumberPyramidBase(baseValues),
      },
      new Set(clueCellIndices),
    ),
  );
}

type PoolPosition = {
  level: NumberPyramidDifficulty;
  entry: NumberPyramidProblemPoolEntry;
};

type EntryVerification = PoolPosition & { problems: string[] };

function verifyEntry({ level, entry }: PoolPosition): EntryVerification {
  const problems: string[] = [];
  const { clues } = toNumberPyramidPooledProblem(entry).problem;
  const answers = listNumberPyramidAnswers(clues, 2);
  if (answers.length !== 1) {
    problems.push(`${answers.length} or more answers`);
  }
  if (answers[0]?.join("") !== entry[0].split(":")[0]) {
    problems.push("the answer is not the encoded one");
  }
  const assessment = assessNumberPyramidDifficulty(clues);
  if (assessment.status !== "classified" || assessment.difficulty !== level) {
    problems.push(`assessed as ${JSON.stringify(assessment)}`);
  } else if (
    JSON.stringify(toEntry(entry[0], clues)) !== JSON.stringify(entry)
  ) {
    problems.push("workload differs");
  }
  return { level, entry, problems };
}

const workers = defineWorkers(import.meta.url, {
  examineCandidate,
  verifyEntry,
});

function getKeyId({
  difficulty,
  baseSize,
  index,
}: NumberPyramidCandidateKey): string {
  return `${difficulty}-${baseSize}-${index}`;
}

function readRecords(path: string | undefined): Map<string, CandidateRecord> {
  const records =
    path === undefined ? [] : resumeJsonLines<CandidateRecord>(path);
  return new Map(
    records
      .filter(({ version }) => version === recordVersion)
      .map((record) => [getKeyId(record.key), record]),
  );
}

type SizedCandidate = {
  baseSize: NumberPyramidBaseSize;
  candidate: NumberPyramidCandidate;
};

async function collectSize(
  level: NumberPyramidDifficulty,
  { baseSize, count }: SizeQuota,
  usedKeys: Set<string>,
  examine: (
    keys: readonly NumberPyramidCandidateKey[],
  ) => Promise<CandidateRecord[]>,
): Promise<SizedCandidate[]> {
  const accepted: SizedCandidate[] = [];
  const examined: CandidateRecord[] = [];
  for (let first = 0; accepted.length < count; first += candidatesPerBatch) {
    const keys = Array.from({ length: candidatesPerBatch }, (_, order) => ({
      difficulty: level,
      baseSize,
      index: first + order,
    }));
    for (const record of await examine(keys)) {
      if (accepted.length === count) {
        break;
      }
      examined.push(record);
      const { candidate } = record;
      const symmetryKey = candidate && getNumberPyramidSymmetryKey(candidate);
      if (candidate && symmetryKey && !usedKeys.has(symmetryKey)) {
        usedKeys.add(symmetryKey);
        accepted.push({ baseSize, candidate });
      }
    }
    console.error(
      `L${level} 下の段${baseSize}: ${examined.length} candidates, ${accepted.length} / ${count}`,
    );
  }
  printSupply(level, baseSize, examined);
  return accepted;
}

/** 大きさごとの順を保ち、件数の比で均等に混ぜる。 */
function interleaveBySize<Item>(
  items: readonly Item[],
  getSize: (item: Item) => number,
): Item[] {
  return [...Map.groupBy(items, getSize)]
    .flatMap(([size, group]) =>
      group.map((item, index) => ({
        item,
        size,
        position: (index + 0.5) / group.length,
      })),
    )
    .sort(
      (left, right) => left.position - right.position || left.size - right.size,
    )
    .map(({ item }) => item);
}

function pickPercentile(values: readonly number[], ratio: number): number {
  return nearestQuantile(sortAscending(values), ratio);
}

function printSupply(
  level: NumberPyramidDifficulty,
  baseSize: number,
  examined: readonly CandidateRecord[],
): void {
  const hitCount = examined.filter(({ candidate }) => candidate).length;
  const times = examined.map(({ milliseconds }) => milliseconds);
  const totalSeconds = times.reduce((sum, time) => sum + time, 0) / 1000;
  console.log(
    `L${level} 下の段${baseSize}: 当たり ${hitCount} / ${examined.length}（${(hitCount / examined.length).toFixed(3)}）、1候補 p50 ${pickPercentile(times, 0.5).toFixed(0)} / p95 ${pickPercentile(times, 0.95).toFixed(0)} ms、1問あたり ${(totalSeconds / hitCount).toFixed(2)} 秒`,
  );
}

async function generatePool(): Promise<void> {
  const jobCount = options.readPositiveInteger("jobs", defaultJobCount);
  const cachePath = options.read("cache");
  const records = readRecords(cachePath);

  async function examine(
    keys: readonly NumberPyramidCandidateKey[],
  ): Promise<CandidateRecord[]> {
    const missing = keys.filter((key) => !records.has(getKeyId(key)));
    const added = await workers.runInProcesses(
      "examineCandidate",
      missing,
      jobCount,
    );
    for (const record of added) {
      records.set(getKeyId(record.key), record);
    }
    if (cachePath !== undefined && added.length > 0) {
      appendJsonLines(cachePath, added);
    }
    return keys.map((key) => records.get(getKeyId(key))!);
  }

  const usedKeys = new Set<string>();
  const levels = {} as Record<
    NumberPyramidDifficulty,
    NumberPyramidProblemPoolEntry[]
  >;
  for (const level of levelIds) {
    const accepted: SizedCandidate[] = [];
    for (const quota of listQuotas(level)) {
      accepted.push(...(await collectSize(level, quota, usedKeys, examine)));
    }
    levels[level] = interleaveBySize(accepted, ({ baseSize }) => baseSize).map(
      ({ candidate }) => createEntry(candidate),
    );
  }
  writeFileSync(
    options.read("out") ?? defaultOutputPath,
    formatPoolJson(
      {
        generatorVersion: NUMBER_PYRAMID_GENERATOR_VERSION,
        difficultyModelVersion: NUMBER_PYRAMID_DIFFICULTY_MODEL_VERSION,
      },
      levels,
    ),
  );
}

function verifyLevelLayout(level: NumberPyramidDifficulty): string[] {
  const identities = listNumberPyramidPoolEntries(level).map(
    toNumberPyramidPoolIdentity,
  );
  const sizes = identities.map(({ conditions }) => conditions.baseSize);
  const quotas = listQuotas(level);
  const problems = quotas.flatMap(({ baseSize, count }) => {
    const actual = sizes.filter((size) => size === baseSize).length;
    return actual === count
      ? []
      : [`L${level} 下の段${baseSize}: ${actual} problems`];
  });
  const total = quotas.reduce((sum, { count }) => sum + count, 0);
  if (sizes.length !== total) {
    problems.push(`L${level}: ${sizes.length} problems`);
  }
  if (interleaveBySize(sizes, (size) => size).join() !== sizes.join()) {
    problems.push(`L${level}: sizes are not interleaved`);
  }
  for (const identity of identities) {
    if (!canSelectNumberPyramidProblemById(level, createProblemId(identity))) {
      problems.push(`${identity.seed}: cannot be selected by problem ID`);
    }
  }
  return problems;
}

/** 生成で使う鍵を通さず、始めに見えている数を左右両方の向きに並べて比べる。 */
function verifyOverlaps(positions: readonly PoolPosition[]): string[] {
  function listFaces({ baseSize, cells }: NumberPyramidBoard): string[] {
    const rows = Array.from({ length: baseSize }, (_, row) => {
      const start = row * baseSize - (row * (row - 1)) / 2;
      return cells.slice(start, start + baseSize - row);
    });
    return [rows, rows.map((row) => row.toReversed())].map((face) =>
      JSON.stringify(face),
    );
  }
  const seedByFace = new Map<string, string>();
  return positions.flatMap(({ entry }) => {
    const faces = listFaces(toNumberPyramidPooledProblem(entry).problem.clues);
    const overlapping = faces.flatMap((face) => seedByFace.get(face) ?? []);
    for (const face of faces) {
      seedByFace.set(face, entry[0]);
    }
    return overlapping.length > 0
      ? [`same problem: ${overlapping[0]} / ${entry[0]}`]
      : [];
  });
}

async function verifyPool(): Promise<void> {
  const startedAt = performance.now();
  const positions = levelIds.flatMap((level) =>
    listNumberPyramidPoolEntries(level).map((entry) => ({ level, entry })),
  );
  const verifications = await workers.runInProcesses(
    "verifyEntry",
    positions,
    options.readPositiveInteger("jobs", defaultJobCount),
  );
  const mismatches = [
    ...verifications.flatMap(({ level, entry, problems }) =>
      problems.map((problem) => `L${level} ${entry[0]}: ${problem}`),
    ),
    ...levelIds.flatMap(verifyLevelLayout),
    ...verifyOverlaps(positions),
  ];
  for (const mismatch of mismatches) {
    console.error(mismatch);
  }
  const restoreTimes = positions.map(({ entry }) => {
    const restoredAt = performance.now();
    toNumberPyramidPooledProblem(entry);
    return performance.now() - restoredAt;
  });
  const json = readFileSync(defaultOutputPath);
  console.log(
    [
      `${verifications.length} 問を確かめた。不一致 ${mismatches.length} 件`,
      `壁時計 ${((performance.now() - startedAt) / 1000).toFixed(0)} 秒、JSON ${json.length} B（gzip ${gzipSync(json, { level: 9 }).length} B）`,
      `1問を復元する時間 p50 ${pickPercentile(restoreTimes, 0.5).toFixed(3)} / p99 ${pickPercentile(restoreTimes, 0.99).toFixed(3)} ms`,
    ].join("\n"),
  );
  process.exitCode = mismatches.length === 0 ? 0 : 1;
}

if (isWorkerProcess()) {
  await workers.serve();
} else if (options.has("verify")) {
  await verifyPool();
} else {
  await generatePool();
}
