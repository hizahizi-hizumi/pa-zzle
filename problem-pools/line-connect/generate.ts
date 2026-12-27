import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { gzipSync } from "node:zlib";
import { difficultyLevels } from "@/games/difficulty";
import {
  assessLineConnectDifficulty,
  type LineConnectDifficulty,
  listLineConnectGenerationConditions,
} from "@/games/line-connect/difficulty";
import {
  analyzeLineConnectDifficulty,
  createLineConnectSolveWorkload,
  type LineConnectDifficultyAnalysis,
} from "@/games/line-connect/problem/difficulty-analysis";
import {
  checkLineConnectSolution,
  findOtherLineConnectSolution,
} from "@/games/line-connect/problem/generation/exact-solver";
import {
  listLineConnectExclusions,
  measureLineIndependence,
} from "@/games/line-connect/problem/generation/exclusion";
import {
  playLineConnectByDrawing,
  playLineConnectByGuessing,
} from "@/games/line-connect/problem/generation/naive-solver";
import { getLineConnectReadingGrid } from "@/games/line-connect/problem/generation/reading-grid";
import {
  createLineConnectBoardForms,
  isSimilarLineConnectBoard,
  type LineConnectBoardForms,
  measureLineConnectDistance,
} from "@/games/line-connect/problem/generation/similarity";
import { generateLineConnectProblem } from "@/games/line-connect/problem/generator";
import {
  LINE_CONNECT_GENERATOR_VERSION,
  type LineConnectGenerationConditions,
  type LineConnectProblemIdentity,
} from "@/games/line-connect/problem/problem";
import {
  encodeLineConnectPoolBoard,
  type LineConnectPooledProblem,
  type LineConnectProblemPool,
  type LineConnectProblemPoolEntry,
  listLineConnectPoolEntries,
  toLineConnectPoolEntry,
  toLineConnectPooledProblem,
} from "@/games/line-connect/problem/problem-pool";
import { selectLineConnectProblemForDifficulty } from "@/games/line-connect/problem-selection";
import {
  formatLineConnectBoard,
  type LineConnectBoard,
  parseLineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import { isLineConnectSolved } from "@/games/line-connect/puzzle/rules";
import { createConnectedLineConnectLine } from "@/games/line-connect/puzzle/state";
import { createProblemSeededRandom } from "@/games/problem-seed";

const defaultPerLevel = 500;

const candidatesPerStream = 1_000_000;

const solutionNodeLimit = 200_000;

const usage = `Usage: bun run --cwd problem-pools generate line-connect [options]

生成条件（盤面の大きさ × 線の本数 × 読みの深さ）ごとに候補番号の順に問題を作り、分析・分類する。レベル 1 から順に、
そのレベルの生成条件（listLineConnectGenerationConditions）ごとに決まった数を、候補番号の順に採る。盤面の大きさで等分し、
その中を線の本数で等分する。採る問題から、線を1本ずつ別々に引けば済む問題など（listLineConnectExclusions）と、
問題集の同じ大きさの問題とよく似た問題（isSimilarLineConnectBoard）を除く。並びは、生成条件ごとの問題を均等に混ぜる。
候補はどれも候補番号だけから決まるので、並べて作っても途中から再開しても、同じ問題集になる。

Options:
  --per-level <n>    レベルごとの問題数 (default: ${defaultPerLevel})
  --jobs <n>         並列ワーカー数 (default: 3)
  --block <n>        1つのワーカーに渡す候補数 (default: 20)
  --max-candidates <n>  生成条件ごとの候補数の上限。達してもそろわなければ失敗で終える (default: 10000)
  --cache-dir <d>    調べた候補を生成条件ごとに <d> へ追記し、あれば読んで続きから作る
  --deadline <s>     この秒数を過ぎたら新しい候補を流さず、調べた分を残して終える（終わっていなければ終了コード 3）
  --verify           生成せず、同梱の問題集の全問を盤面だけから確かめ直す。総当たりで答えが1通りかを確かめ、
                     読み直してレベルと作業の量を比べ、採り方の決まりを全問の組から数え直し、分布・大きさ・選択時間を出す
  --regenerate <n>   --verify と一緒に使う。各レベル n 問を identity から作り直して、盤面が同じかを確かめる
  --naive <n>        --verify と一緒に使う。各レベル n 問に素朴な解き方を5回ずつ当てる`;

const outputPath = new URL(
  "../../frontend/src/games/line-connect/problem/problem-pool.json",
  import.meta.url,
);

type AnalyzedDifficulty = Extract<
  LineConnectDifficultyAnalysis,
  { status: "analyzed" }
>;

/** 分類に使う特徴と、分布を見るための特徴。 */
type ProblemMeasures = {
  cellCount: number;
  lineCount: number;
  stallCount: number;
  deadEndCount: number;
  cutOffCount: number;
  crossingCount: number;
  bottleneckCount: number;
  chainCount: number;
  longChainCount: number;
  readingDepth: number;
  uniquenessAwareChainCount: number;
  detourLineCount: number;
  medianCandidateCount: number;
  entryRatio: number;
  shortLineRatio: number;
  longestLineRatio: number;
};

/**
 * 調べた候補。`outcome` は `unreadable`・`invalid`・`unsupported`・`unlisted`・`level-<n>` のどれか。
 * レベルに当たった候補だけが、盤面・答えの線・除く理由を持つ。
 */
type Candidate = {
  index: number;
  milliseconds: number;
  outcome: string;
  hit?: {
    board: string;
    lines: readonly (readonly number[])[];
    exclusions: readonly string[];
  };
};

/** 1つの生成条件で作る候補の列。seed の頭に列の番号を付け、列どうしで同じ乱数を使わない。 */
type Stream = {
  key: string;
  number: number;
  conditions: LineConnectGenerationConditions;
};

function readOption(name: string): string | undefined {
  const index = Bun.argv.indexOf(`--${name}`);
  return index >= 0 ? Bun.argv[index + 1] : undefined;
}

function hasOption(name: string): boolean {
  return Bun.argv.includes(`--${name}`);
}

function readPositiveInteger(name: string, fallback: number): number {
  const value = hasOption(name) ? Number(readOption(name)) : fallback;
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`--${name} must be a positive integer`);
  }
  return value;
}

function describeSize({
  width,
  height,
}: Pick<LineConnectBoard, "width" | "height">): string {
  return `${width}x${height}`;
}

function toStreamKey(conditions: LineConnectGenerationConditions): string {
  const { lineCount, readingDepthLimit, deepeningStepCount } = conditions;
  return `${describeSize(conditions)}-${lineCount}-${readingDepthLimit}-${deepeningStepCount}`;
}

const streams: ReadonlyMap<string, Stream> = new Map(
  [
    ...new Map(
      difficultyLevels
        .flatMap(({ id }) => listLineConnectGenerationConditions(id))
        .map((conditions) => [toStreamKey(conditions), conditions] as const),
    ),
  ].map(([key, conditions], index) => [
    key,
    { key, number: index + 1, conditions },
  ]),
);

function createIdentity(
  { number, conditions }: Stream,
  index: number,
): LineConnectProblemIdentity {
  return {
    generatorVersion: LINE_CONNECT_GENERATOR_VERSION,
    seed: String(number * candidatesPerStream + index),
    conditions,
  };
}

function splitEvenly(total: number, partCount: number): number[] {
  const base = Math.floor(total / partCount);
  const rest = total % partCount;
  return Array.from(
    { length: partCount },
    (_, index) => base + (index >= partCount - rest ? 1 : 0),
  );
}

type Quota = { stream: Stream; count: number };

/** 盤面の大きさごとに同じ数、その中は線の本数ごとに同じ数。割り切れない分は、広い盤面と多い本数へ回す。 */
function listQuotas(
  difficulty: LineConnectDifficulty,
  perLevel: number,
): Quota[] {
  const streamsBySize = Map.groupBy(
    listLineConnectGenerationConditions(difficulty).map(
      (conditions) => streams.get(toStreamKey(conditions))!,
    ),
    ({ conditions }) => describeSize(conditions),
  );
  const sizeCounts = splitEvenly(perLevel, streamsBySize.size);
  return [...streamsBySize.values()].flatMap((sameSize, sizeIndex) => {
    const counts = splitEvenly(sizeCounts[sizeIndex]!, sameSize.length);
    return sameSize.map((stream, index) => ({ stream, count: counts[index]! }));
  });
}

function toGrid({ width, height }: LineConnectBoard) {
  return getLineConnectReadingGrid(width, height);
}

function describeOutcome(analysis: LineConnectDifficultyAnalysis): string {
  const assessment = assessLineConnectDifficulty(analysis);
  switch (assessment.status) {
    case "classified":
      return `level-${assessment.difficulty}`;
    case "out-of-range":
      return "unlisted";
    default:
      return assessment.status;
  }
}

function evaluateCandidate(stream: Stream, index: number): Candidate {
  const startedAt = performance.now();
  const result = generateLineConnectProblem(createIdentity(stream, index));
  if (result.status === "rejected") {
    return {
      index,
      milliseconds: performance.now() - startedAt,
      outcome: result.reason,
    };
  }
  const { difficultyAnalysis, problem } = result;
  const assessment = assessLineConnectDifficulty(difficultyAnalysis);
  const outcome = describeOutcome(difficultyAnalysis);
  if (
    difficultyAnalysis.status !== "analyzed" ||
    assessment.status !== "classified"
  ) {
    return { index, milliseconds: performance.now() - startedAt, outcome };
  }
  const { lines } = difficultyAnalysis;
  const grid = toGrid(problem.board);
  const hit = {
    board: encodeLineConnectPoolBoard(problem.board),
    lines,
    exclusions: listLineConnectExclusions(
      assessment.difficulty,
      grid,
      lines,
      measureLineIndependence(grid, problem.board.pairs),
    ),
  };
  return { index, milliseconds: performance.now() - startedAt, outcome, hit };
}

function runWorker(args: readonly string[]): void {
  const [streamKey, start, count] = args;
  const stream = streams.get(streamKey!)!;
  const end = Number(start) + Number(count);
  for (let index = Number(start); index < end; index += 1) {
    console.log(JSON.stringify(evaluateCandidate(stream, index)));
  }
}

type Batch = { stream: Stream; start: number; count: number };

async function runBatch({ stream, start, count }: Batch): Promise<Candidate[]> {
  const worker = Bun.spawn(
    [
      process.execPath,
      Bun.fileURLToPath(import.meta.url),
      "--worker",
      stream.key,
      String(start),
      String(count),
    ],
    { stdout: "pipe", stderr: "inherit" },
  );
  const output = await new Response(worker.stdout).text();
  if ((await worker.exited) !== 0) {
    throw new Error(`Worker failed for ${stream.key} from ${start}`);
  }
  return output
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as Candidate);
}

type StreamSelection = {
  difficulty: LineConnectDifficulty;
  stream: Stream;
  count: number;
  chosen: Candidate[];
  scannedCount: number;
  hitCount: number;
  exclusionCounts: Map<string, number>;
  similarCount: number;
};

/** レベル 1 から順に、生成条件ごとに候補番号の順で、除く理由が無く、先に採ったどの問題とも似ていない候補を採る。 */
function selectProblems(
  candidatesByStream: ReadonlyMap<string, readonly Candidate[]>,
  perLevel: number,
): StreamSelection[] {
  const takenFormsBySize = new Map<string, LineConnectBoardForms[]>();
  return difficultyLevels.flatMap(({ id }) =>
    listQuotas(id, perLevel).map(({ stream, count }) => {
      const selection: StreamSelection = {
        difficulty: id,
        stream,
        count,
        chosen: [],
        scannedCount: 0,
        hitCount: 0,
        exclusionCounts: new Map(),
        similarCount: 0,
      };
      const size = describeSize(stream.conditions);
      const takenForms = takenFormsBySize.get(size) ?? [];
      takenFormsBySize.set(size, takenForms);
      for (const candidate of candidatesByStream.get(stream.key) ?? []) {
        if (selection.chosen.length >= count) {
          break;
        }
        selection.scannedCount += 1;
        const { hit, outcome } = candidate;
        if (outcome !== `level-${id}` || !hit) {
          continue;
        }
        selection.hitCount += 1;
        if (hit.exclusions.length > 0) {
          for (const exclusion of hit.exclusions) {
            selection.exclusionCounts.set(
              exclusion,
              (selection.exclusionCounts.get(exclusion) ?? 0) + 1,
            );
          }
          continue;
        }
        const forms = createLineConnectBoardForms({
          ...stream.conditions,
          lines: hit.lines,
        });
        const isSimilar = takenForms.some((taken) =>
          isSimilarLineConnectBoard(measureLineConnectDistance(forms, taken)),
        );
        if (isSimilar) {
          selection.similarCount += 1;
          continue;
        }
        takenForms.push(forms);
        selection.chosen.push(candidate);
      }
      return selection;
    }),
  );
}

/**
 * 生成条件ごとの列を、それぞれの順を保ったまま、件数の比で均等に混ぜる。
 * 同じ大きさの盤面が続かないよう、線の本数の偶奇・マスの数の順に列を並べておく。
 */
function interleaveSelections(
  selections: readonly StreamSelection[],
): { stream: Stream; candidate: Candidate }[] {
  function rankStream({ conditions }: Stream): number {
    const { width, height, lineCount } = conditions;
    return (lineCount % 2) * 1000 + width * height;
  }
  return selections
    .toSorted(
      (left, right) => rankStream(left.stream) - rankStream(right.stream),
    )
    .flatMap(({ stream, chosen }, order) =>
      chosen.map((candidate, index) => ({
        position: (index + 0.5) / chosen.length,
        order,
        stream,
        candidate,
      })),
    )
    .sort(
      (left, right) =>
        left.position - right.position || left.order - right.order,
    );
}

function readCache(
  cacheDirectory: string | undefined,
  streamKey: string,
): Candidate[] {
  const path = `${cacheDirectory}/${streamKey}.jsonl`;
  if (cacheDirectory === undefined || !existsSync(path)) {
    return [];
  }
  return readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line) as Candidate);
}

/** 並べて調べた候補を候補番号の順にし、0 から途切れずに続く所までを返す。 */
function takeContiguous(candidates: readonly Candidate[]): Candidate[] {
  const sorted = candidates.toSorted((left, right) => left.index - right.index);
  const gap = sorted.findIndex(({ index }, position) => index !== position);
  return gap < 0 ? sorted : sorted.slice(0, gap);
}

function quantile(sortedValues: readonly number[], ratio: number): number {
  if (sortedValues.length === 0) {
    return Number.NaN;
  }
  const position = (sortedValues.length - 1) * ratio;
  const lower = Math.floor(position);
  const lowerValue = sortedValues[lower]!;
  return (
    lowerValue +
    (sortedValues[Math.ceil(position)]! - lowerValue) * (position - lower)
  );
}

function sortNumbers(values: readonly number[]): number[] {
  return values.toSorted((left, right) => left - right);
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const sorted = sortNumbers(values);
  return `${[0.1, 0.5, 0.9].map((ratio) => formatNumber(quantile(sorted, ratio))).join("/")} (${formatNumber(sorted[0] ?? Number.NaN)}〜${formatNumber(sorted.at(-1) ?? Number.NaN)})`;
}

function countBy<T>(values: readonly T[], keyOf: (value: T) => string): string {
  return [...Map.groupBy(values, keyOf)]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, group]) => `${key} ${group.length}`)
    .join("、");
}

function printTable(
  headers: readonly string[],
  rows: readonly (readonly (string | number)[])[],
): void {
  console.log(`| ${headers.join(" | ")} |`);
  console.log(`|${headers.map(() => "---").join("|")}|`);
  for (const row of rows) {
    console.log(`| ${row.join(" | ")} |`);
  }
}

function printGenerationReport(
  candidatesByStream: ReadonlyMap<string, readonly Candidate[]>,
  selections: readonly StreamSelection[],
): void {
  console.log("\n## 収率と時間（採り終えた候補番号まで。E1・E2）");
  printTable(
    [
      "L",
      "生成条件",
      "採った",
      "見た候補",
      "レベルに当たった",
      "除いた理由",
      "似た問題で除いた",
      "候補/問",
      "CPU 秒/問",
      "1候補 平均 / p95 ms",
    ],
    selections.map(
      ({
        difficulty,
        stream,
        chosen,
        scannedCount,
        hitCount,
        exclusionCounts,
        similarCount,
      }) => {
        const milliseconds = sortNumbers(
          candidatesByStream
            .get(stream.key)!
            .slice(0, scannedCount)
            .map((candidate) => candidate.milliseconds),
        );
        const total = milliseconds.reduce((sum, value) => sum + value, 0);
        return [
          difficulty,
          stream.key,
          chosen.length,
          scannedCount,
          hitCount,
          [...exclusionCounts]
            .map(([exclusion, count]) => `${exclusion} ${count}`)
            .join("、") || "-",
          similarCount,
          formatNumber(scannedCount / chosen.length),
          (total / 1000 / chosen.length).toFixed(3),
          `${(total / scannedCount).toFixed(1)} / ${quantile(milliseconds, 0.95).toFixed(1)}`,
        ];
      },
    ),
  );
  const allCandidates = [...candidatesByStream.values()].flat();
  console.log(
    `\n調べた候補 ${allCandidates.length}（${countBy(allCandidates, ({ outcome }) => outcome)}）、CPU ${(allCandidates.reduce((sum, { milliseconds }) => sum + milliseconds, 0) / 1000).toFixed(0)} 秒（A1・E1）`,
  );
}

function planBatches(
  candidatesByStream: ReadonlyMap<string, readonly Candidate[]>,
  selections: readonly StreamSelection[],
  block: number,
  maximumCandidates: number,
): Batch[] {
  const wantedCounts = new Map<Stream, number>();
  for (const { stream, count, chosen } of selections) {
    const shortage = count - chosen.length;
    if (shortage === 0) {
      continue;
    }
    const scannedCount = candidatesByStream.get(stream.key)!.length;
    if (scannedCount >= maximumCandidates) {
      throw new Error(
        `${stream.key}: ${scannedCount} 候補で ${chosen.length}/${count} 問しかそろわない`,
      );
    }
    const rate = Math.max(chosen.length, 1) / Math.max(scannedCount, block);
    wantedCounts.set(
      stream,
      Math.max(wantedCounts.get(stream) ?? 0, Math.ceil(shortage / rate)),
    );
  }
  return [...wantedCounts].flatMap(([stream, wantedCount]) => {
    const start = candidatesByStream.get(stream.key)!.length;
    // 収率の見積もりが粗いうちに作りすぎないよう、1回に増やすのは今の候補数までにする。
    const count = Math.min(
      wantedCount,
      Math.max(start, block * 4),
      maximumCandidates - start,
    );
    return Array.from({ length: Math.ceil(count / block) }, (_, index) => ({
      stream,
      start: start + index * block,
      count: block,
    }));
  });
}

async function generatePool(): Promise<void> {
  const perLevel = readPositiveInteger("per-level", defaultPerLevel);
  const jobs = readPositiveInteger("jobs", 3);
  const block = readPositiveInteger("block", 20);
  const maximumCandidates = readPositiveInteger("max-candidates", 10_000);
  const deadline = hasOption("deadline")
    ? performance.now() + readPositiveInteger("deadline", 1) * 1000
    : Number.POSITIVE_INFINITY;
  const cacheDirectory = readOption("cache-dir");
  if (cacheDirectory !== undefined) {
    mkdirSync(cacheDirectory, { recursive: true });
  }
  const candidatesByStream = new Map(
    [...streams.keys()].map((key) => [
      key,
      takeContiguous(readCache(cacheDirectory, key)),
    ]),
  );
  const startedAt = performance.now();

  while (true) {
    const selections = selectProblems(candidatesByStream, perLevel);
    const queue = planBatches(
      candidatesByStream,
      selections,
      block,
      maximumCandidates,
    );
    const chosenCount = selections.reduce(
      (sum, { chosen }) => sum + chosen.length,
      0,
    );
    console.log(
      `${((performance.now() - startedAt) / 1000).toFixed(0)} 秒: ${chosenCount} 問`,
    );
    if (queue.length === 0) {
      writePool(selections);
      printGenerationReport(candidatesByStream, selections);
      return;
    }
    if (performance.now() > deadline) {
      console.log("期限を過ぎたので止める");
      process.exit(3);
    }
    await Promise.all(
      Array.from({ length: jobs }, async () => {
        for (
          let batch = queue.shift();
          batch && performance.now() <= deadline;
          batch = queue.shift()
        ) {
          const candidates = await runBatch(batch);
          candidatesByStream.get(batch.stream.key)!.push(...candidates);
          if (cacheDirectory !== undefined) {
            appendFileSync(
              `${cacheDirectory}/${batch.stream.key}.jsonl`,
              `${candidates.map((candidate) => JSON.stringify(candidate)).join("\n")}\n`,
            );
          }
        }
      }),
    );
    for (const [key, candidates] of candidatesByStream) {
      candidatesByStream.set(key, takeContiguous(candidates));
    }
  }
}

function writePool(selections: readonly StreamSelection[]): void {
  const pool: LineConnectProblemPool = {
    generatorVersion: LINE_CONNECT_GENERATOR_VERSION,
    levels: Object.fromEntries(
      difficultyLevels.map(({ id }) => [
        id,
        interleaveSelections(
          selections.filter(({ difficulty }) => difficulty === id),
        ).map(({ stream, candidate }) => {
          const problem = {
            board: parseLineConnectBoard(candidate.hit!.board.split("/")),
          };
          return toLineConnectPoolEntry(
            { problem, identity: createIdentity(stream, candidate.index) },
            createLineConnectSolveWorkload(analyzeSolved(problem.board)),
          );
        }),
      ]),
    ) as unknown as LineConnectProblemPool["levels"],
  };
  writeFileSync(outputPath, formatPoolJson(pool));
}

function analyzeSolved(board: LineConnectBoard): AnalyzedDifficulty {
  const analysis = analyzeLineConnectDifficulty({ board });
  if (analysis.status !== "analyzed") {
    throw new Error(`${encodeLineConnectPoolBoard(board)}: ${analysis.status}`);
  }
  return analysis;
}

/** 1問を1行にして、差分を読みやすくする。 */
function formatPoolJson(pool: LineConnectProblemPool): string {
  const levels = difficultyLevels
    .map(
      ({ id }) =>
        `    "${id}": [\n${pool.levels[id]
          .map((entry) => `      ${JSON.stringify(entry)}`)
          .join(",\n")}\n    ]`,
    )
    .join(",\n");
  return `{\n  "generatorVersion": ${JSON.stringify(pool.generatorVersion)},\n  "levels": {\n${levels}\n  }\n}\n`;
}

function measureProblem({
  cellCount,
  lineCount,
  lines,
  stalls,
  reading,
}: AnalyzedDifficulty): ProblemMeasures {
  const lengths = lines.map(({ length }) => length);
  return {
    cellCount,
    lineCount,
    stallCount: reading.stallCount,
    deadEndCount: reading.deadEndCount,
    cutOffCount: reading.cutOffCount,
    crossingCount: reading.crossingCount,
    bottleneckCount: reading.bottleneckCount,
    chainCount: reading.chainCount,
    longChainCount: reading.longChainCount,
    readingDepth: reading.readingDepth,
    uniquenessAwareChainCount: reading.uniquenessAwareChainCount,
    detourLineCount: reading.detourLineCount,
    medianCandidateCount:
      stalls.length === 0
        ? 0
        : quantile(
            sortNumbers(stalls.map(({ candidateCount }) => candidateCount)),
            0.5,
          ),
    entryRatio: reading.entryRatio,
    shortLineRatio: lengths.filter((length) => length <= 4).length / lineCount,
    longestLineRatio: Math.max(...lengths) / cellCount,
  };
}

const measureLabels = {
  cellCount: "マス",
  lineCount: "線",
  stallCount: "手詰まり",
  deadEndCount: "行き止まり",
  cutOffCount: "切り離し",
  crossingCount: "横切り",
  bottleneckCount: "くびれ",
  chainCount: "連鎖",
  longChainCount: "2回以上延ばす連鎖",
  readingDepth: "最も深い読み",
  uniquenessAwareChainCount: "答えは1通りの近道でも残る連鎖",
  detourLineCount: "遠回りする線",
  medianCandidateCount: "1つの手詰まりで効く所",
  entryRatio: "解き始めに決まる割合",
  shortLineRatio: "4マス以下の線の割合",
  longestLineRatio: "最も長い線の割合",
} as const satisfies Record<keyof ProblemMeasures, string>;

function printMeasureTable(
  rows: readonly (readonly [string, readonly ProblemMeasures[]])[],
): void {
  const keys = Object.keys(measureLabels) as (keyof ProblemMeasures)[];
  printTable(
    ["L", "件数", ...keys.map((key) => measureLabels[key])],
    rows.map(([label, measures]) => [
      label,
      measures.length,
      ...keys.map((key) =>
        describeDistribution(measures.map((measure) => measure[key])),
      ),
    ]),
  );
}

/** 同じ値には平均の順位を付ける。 */
function toRanks(values: readonly number[]): number[] {
  const sorted = sortNumbers(values);
  return values.map(
    (value) => (sorted.indexOf(value) + sorted.lastIndexOf(value)) / 2,
  );
}

function correlateRanks(
  left: readonly number[],
  right: readonly number[],
): number {
  const leftRanks = toRanks(left);
  const rightRanks = toRanks(right);
  const mean = (left.length - 1) / 2;
  function sumProducts(first: number[], second: number[]): number {
    return first.reduce(
      (sum, rank, index) => sum + (rank - mean) * (second[index]! - mean),
      0,
    );
  }
  return (
    sumProducts(leftRanks, rightRanks) /
    Math.sqrt(
      sumProducts(leftRanks, leftRanks) * sumProducts(rightRanks, rightRanks),
    )
  );
}

function printCorrelations(
  problemsByLevel: ReadonlyMap<
    LineConnectDifficulty,
    readonly VerifiedProblem[]
  >,
): void {
  const pairs = [
    ["stallCount", "cellCount"],
    ["chainCount", "cellCount"],
    ["chainCount", "readingDepth"],
    ["chainCount", "stallCount"],
    ["stallCount", "medianCandidateCount"],
  ] as const satisfies readonly (readonly [
    keyof ProblemMeasures,
    keyof ProblemMeasures,
  ])[];
  console.log("\n## レベルの中での順位相関（A5・B4。値が1種類なら NaN）");
  printTable(
    [
      "L",
      ...pairs.map(
        ([left, right]) => `${measureLabels[left]} × ${measureLabels[right]}`,
      ),
    ],
    [...problemsByLevel].map(([id, problems]) => [
      id,
      ...pairs.map(([left, right]) =>
        correlateRanks(
          problems.map(({ measures }) => measures[left]),
          problems.map(({ measures }) => measures[right]),
        ).toFixed(2),
      ),
    ]),
  );
  const all = [...problemsByLevel].flatMap(([id, problems]) =>
    problems.map(({ measures }) => [Number(id), measures.cellCount] as const),
  );
  console.log(
    `マスの数とレベルの順位相関 ${correlateRanks(
      all.map(([level]) => level),
      all.map(([, cellCount]) => cellCount),
    ).toFixed(2)}（B2）`,
  );
}

type VerifiedProblem = {
  difficulty: LineConnectDifficulty;
  label: string;
  pooled: LineConnectPooledProblem;
  lines: readonly (readonly number[])[];
  measures: ProblemMeasures;
  stallSignature: string;
};

/** 1問を盤面だけから解き直し、問題集に書いてある値と、そのレベルに置いてよい問題かを確かめる。 */
function verifyEntry(
  difficulty: LineConnectDifficulty,
  entry: LineConnectProblemPoolEntry,
  failures: string[],
): VerifiedProblem | null {
  const pooled = toLineConnectPooledProblem(entry);
  const { board } = pooled.problem;
  const label = `L${difficulty} ${entry[0]}`;
  const grid = toGrid(board);
  const check = checkLineConnectSolution(grid, board.pairs, solutionNodeLimit);
  if (check.status !== "unique") {
    failures.push(`${label}: 総当たりで ${check.status}`);
    return null;
  }
  const { lines } = check;
  if (!isLineConnectSolved(board, lines.map(createConnectedLineConnectLine))) {
    failures.push(`${label}: 答えがプレイ側の判定を通らない`);
  }
  const terminals = board.pairs.flat();
  const firstTerminals = board.pairs.map(([first]) => first);
  if (
    board.pairs.some(([first, second]) => first > second) ||
    firstTerminals.some((cell, line) => cell < (firstTerminals[line - 1] ?? 0))
  ) {
    failures.push(`${label}: 線の番号が左上から読んだ順でない ${terminals}`);
  }
  const analysis = analyzeSolved(board);
  const outcome = describeOutcome(analysis);
  if (outcome !== `level-${difficulty}`) {
    failures.push(`${label}: 分析し直すと ${outcome}`);
  }
  if (JSON.stringify(analysis.lines) !== JSON.stringify(lines)) {
    failures.push(`${label}: 読んで解いた線が、総当たりの答えとちがう`);
  }
  if (
    JSON.stringify(createLineConnectSolveWorkload(analysis)) !==
    JSON.stringify(pooled.workload)
  ) {
    failures.push(`${label}: 作業の量が、分析し直した値とちがう`);
  }
  const exclusions = listLineConnectExclusions(
    difficulty,
    grid,
    lines,
    measureLineIndependence(grid, board.pairs),
  );
  if (exclusions.length > 0) {
    failures.push(`${label}: 除く問題が入っている（${exclusions.join("、")}）`);
  }
  return {
    difficulty,
    label,
    pooled,
    lines,
    measures: measureProblem(analysis),
    stallSignature: `${describeSize(board)}|${analysis.stalls.map(({ kind, depth, candidateCount }) => `${kind}${depth}x${candidateCount}`).join(",")}`,
  };
}

/** 盤面を転置した問題と上下に裏返した問題を読み直し、レベルが変わる問題の数を返す。 */
function countLevelChangesByOrientation(
  problems: readonly VerifiedProblem[],
): number {
  return problems.filter(({ difficulty, pooled }) => {
    const rows = formatLineConnectBoard(pooled.problem.board);
    const transposed = Array.from(rows[0]!, (_, column) =>
      rows.map((row) => row[column]).join(""),
    );
    return [transposed, rows.toReversed()].some(
      (oriented) =>
        describeOutcome(
          analyzeLineConnectDifficulty({
            board: parseLineConnectBoard(oriented),
          }),
        ) !== `level-${difficulty}`,
    );
  }).length;
}

function verifySimilarity(
  problems: readonly VerifiedProblem[],
  failures: string[],
): void {
  console.log(
    "\n## 似た問題（E3。同じ大きさの全部の組を、回転・反転でそろえて比べる）",
  );
  const problemsBySize = Map.groupBy(problems, ({ pooled }) =>
    describeSize(pooled.problem.board),
  );
  const rows = [...problemsBySize].map(([size, sameSize]) => {
    const forms = sameSize.map(({ pooled, lines }) =>
      createLineConnectBoardForms({ ...pooled.problem.board, lines }),
    );
    let similarCount = 0;
    let fewestPairs = Number.POSITIVE_INFINITY;
    let lowestLineRatio = Number.POSITIVE_INFINITY;
    for (let left = 0; left < sameSize.length; left += 1) {
      for (let right = left + 1; right < sameSize.length; right += 1) {
        const distance = measureLineConnectDistance(
          forms[left]!,
          forms[right]!,
        );
        fewestPairs = Math.min(fewestPairs, distance.differentPairCount);
        lowestLineRatio = Math.min(
          lowestLineRatio,
          distance.differentLineRatio,
        );
        if (isSimilarLineConnectBoard(distance)) {
          similarCount += 1;
          failures.push(
            `${sameSize[left]!.label} と ${sameSize[right]!.label} が似ている`,
          );
        }
      }
    }
    return [
      size,
      sameSize.length,
      similarCount,
      fewestPairs,
      lowestLineRatio.toFixed(2),
    ];
  });
  printTable(
    ["盤面", "問", "似た組", "ちがう丸の組の最小", "ちがう線の割合の最小"],
    rows,
  );
}

function runNaivePlays(
  problemsByLevel: ReadonlyMap<
    LineConnectDifficulty,
    readonly VerifiedProblem[]
  >,
  problemsPerLevel: number,
): void {
  const attemptCount = 5;
  console.log(
    `\n## 素朴な解き方（D1。各レベルの先頭から ${problemsPerLevel} 問 × ${attemptCount} 回）`,
  );
  const rows = [...problemsByLevel].map(([id, problems]) => {
    const attemptsByProblem = problems
      .slice(0, problemsPerLevel)
      .map(({ pooled }) => {
        const { board } = pooled.problem;
        const grid = toGrid(board);
        return Array.from({ length: attemptCount }, (_, attempt) => {
          const random = createProblemSeededRandom(
            `line-connect-naive:${pooled.identity.seed}:${attempt}`,
          );
          return {
            drawing: playLineConnectByDrawing(grid, board.pairs, random),
            guessing: playLineConnectByGuessing(
              grid,
              board.pairs,
              random,
              false,
            ),
            readingAhead: playLineConnectByGuessing(
              grid,
              board.pairs,
              random,
              true,
            ),
          };
        });
      });
    const attempts = attemptsByProblem.flat();
    function toPercent(
      isMatched: (attempt: (typeof attempts)[number]) => boolean,
    ) {
      return `${((attempts.filter(isMatched).length / attempts.length) * 100).toFixed(0)}%`;
    }
    return [
      id,
      toPercent(({ drawing }) => drawing.solved),
      describeDistribution(
        attempts
          .filter(({ drawing }) => drawing.solved)
          .map(({ drawing }) => drawing.drawnLineRatio),
      ),
      countBy(attemptsByProblem, (problemAttempts) =>
        String(problemAttempts.filter(({ drawing }) => drawing.solved).length),
      ),
      toPercent(({ guessing }) => guessing.solved && guessing.undoCount === 0),
      toPercent(({ guessing }) => guessing.solved && guessing.undoCount <= 2),
      describeDistribution(attempts.map(({ guessing }) => guessing.undoCount)),
      toPercent(
        ({ readingAhead }) =>
          readingAhead.solved && readingAhead.undoCount === 0,
      ),
      toPercent(
        ({ readingAhead }) =>
          readingAhead.solved && readingAhead.undoCount <= 2,
      ),
      describeDistribution(
        attempts.map(({ readingAhead }) => readingAhead.undoCount),
      ),
    ];
  });
  printTable(
    [
      "L",
      "引き直すだけで解けた",
      "引いた線 ÷ 線の本数（解けた回）",
      "引き直すだけで解けた回数ごとの問題数",
      "当てずっぽうで戻さず解けた",
      "2回以内の戻しで解けた",
      "戻した回数",
      "1手先を読んで戻さず解けた",
      "2回以内の戻しで解けた",
      "戻した回数",
    ],
    rows,
  );
}

function verifyRegeneration(
  problemsByLevel: ReadonlyMap<
    LineConnectDifficulty,
    readonly VerifiedProblem[]
  >,
  problemsPerLevel: number,
  failures: string[],
): void {
  const startedAt = performance.now();
  const problems = [...problemsByLevel.values()].flatMap((levelProblems) =>
    levelProblems.slice(0, problemsPerLevel),
  );
  const different = problems.filter(({ pooled }) => {
    const regenerated = generateLineConnectProblem(pooled.identity);
    return (
      regenerated.status !== "generated" ||
      encodeLineConnectPoolBoard(regenerated.problem.board) !==
        encodeLineConnectPoolBoard(pooled.problem.board)
    );
  });
  failures.push(
    ...different.map(
      ({ label }) => `${label}: identity から同じ盤面が作れない`,
    ),
  );
  console.log(
    `\nidentity から作り直した ${problems.length} 問のうち、盤面のちがう問題 ${different.length}（A2。${((performance.now() - startedAt) / 1000).toFixed(0)} 秒）`,
  );
}

function verifyPool(): void {
  const startedAt = performance.now();
  // 書き方の誤りは、時間のかかる確かめの前に止める。
  const regenerateCount = hasOption("regenerate")
    ? readPositiveInteger("regenerate", 1)
    : null;
  const naiveCount = hasOption("naive")
    ? readPositiveInteger("naive", 1)
    : null;
  const failures: string[] = [];
  const problemsByLevel = new Map<LineConnectDifficulty, VerifiedProblem[]>();
  for (const { id } of difficultyLevels) {
    const entries = listLineConnectPoolEntries(id);
    problemsByLevel.set(
      id,
      entries.flatMap((entry) => verifyEntry(id, entry, failures) ?? []),
    );
    const conditionCounts = Map.groupBy(
      entries.map((entry) => toLineConnectPooledProblem(entry).identity),
      ({ conditions }) => toStreamKey(conditions),
    );
    for (const { stream, count } of listQuotas(id, entries.length)) {
      const actual = conditionCounts.get(stream.key)?.length ?? 0;
      if (actual !== count) {
        failures.push(
          `L${id} ${stream.key}: ${actual} 問（決めた数は ${count}）`,
        );
      }
    }
    console.log(
      `L${id}: ${entries.length} 問。${[...conditionCounts].map(([key, identities]) => `${key} ${identities.length}`).join("、")}`,
    );
  }
  const problems = [...problemsByLevel.values()].flat();
  const seeds = new Set(problems.map(({ pooled }) => pooled.identity.seed));
  if (seeds.size !== problems.length) {
    failures.push(`seed の重なる問題が ${problems.length - seeds.size} 問ある`);
  }

  console.log("\n## 採った問題の特徴（B1・B3・C1・C3）");
  printMeasureTable(
    [...problemsByLevel].map(([id, levelProblems]) => [
      id,
      levelProblems.map(({ measures }) => measures),
    ]),
  );
  console.log("\n## 盤面の大きさごとの特徴（B2・C2）");
  printMeasureTable(
    [...problemsByLevel].flatMap(([id, levelProblems]) =>
      [
        ...Map.groupBy(levelProblems, ({ pooled }) =>
          describeSize(pooled.problem.board),
        ),
      ].map(
        ([size, sameSize]) =>
          [`L${id} ${size}`, sameSize.map(({ measures }) => measures)] as const,
      ),
    ),
  );
  console.log("\n## 読みの種類の現れる問題の割合（B5）");
  const kinds = [
    [
      "行き止まりか切り離し",
      (measures) => measures.deadEndCount + measures.cutOffCount > 0,
    ],
    ["横切り", (measures) => measures.crossingCount > 0],
    ["くびれ", (measures) => measures.bottleneckCount > 0],
    [
      "1〜2回延ばす連鎖",
      (measures) => measures.chainCount > 0 && measures.readingDepth <= 3,
    ],
    ["3回以上延ばす連鎖", (measures) => measures.readingDepth > 3],
  ] as const satisfies readonly (readonly [
    string,
    (measures: ProblemMeasures) => boolean,
  ])[];
  printTable(
    ["L", ...kinds.map(([label]) => label)],
    [...problemsByLevel].map(([id, levelProblems]) => [
      id,
      ...kinds.map(
        ([, appears]) =>
          `${((levelProblems.filter(({ measures }) => appears(measures)).length / levelProblems.length) * 100).toFixed(0)}%`,
      ),
    ]),
  );
  printCorrelations(problemsByLevel);

  console.log("\n## 向き・手順の重なり・並び（A3・E3・E2）");
  printTable(
    [
      "L",
      "向きを変えるとレベルの変わる問題",
      "盤面の大きさと手詰まりの並びが同じ問題",
      "同じ大きさの盤面の続きの最長",
      "丸の組を知らないと別の埋め方がある問題",
    ],
    [...problemsByLevel].map(([id, levelProblems]) => [
      id,
      countLevelChangesByOrientation(levelProblems),
      levelProblems.length -
        new Set(levelProblems.map(({ stallSignature }) => stallSignature)).size,
      countLongestSizeRun(levelProblems),
      countUnpairedFillings(levelProblems),
    ]),
  );
  verifySimilarity(problems, failures);

  const json = readFileSync(outputPath);
  console.log(
    `\n問題集: ${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト（E4）`,
  );
  const selectionTimes = difficultyLevels.flatMap(({ id }) =>
    Array.from({ length: 200 }, (_, attempt) => {
      const selectedAt = performance.now();
      selectLineConnectProblemForDifficulty(id, `verify-${attempt}`);
      return performance.now() - selectedAt;
    }),
  );
  console.log(
    `選んで復元する時間: ${describeDistribution(selectionTimes)} ms（E4）`,
  );

  if (regenerateCount !== null) {
    verifyRegeneration(problemsByLevel, regenerateCount, failures);
  }
  if (naiveCount !== null) {
    runNaivePlays(problemsByLevel, naiveCount);
  }
  console.log(
    `\n確かめた時間 ${((performance.now() - startedAt) / 1000).toFixed(1)} 秒`,
  );
  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log("--verify: 不一致 0 件");
}

function countLongestSizeRun(problems: readonly VerifiedProblem[]): number {
  let longest = 0;
  let current = 0;
  let previousSize = "";
  for (const { pooled } of problems) {
    const size = describeSize(pooled.problem.board);
    current = size === previousSize ? current + 1 : 1;
    longest = Math.max(longest, current);
    previousSize = size;
  }
  return longest;
}

function countUnpairedFillings(problems: readonly VerifiedProblem[]): number {
  return problems.filter(({ pooled, lines }) => {
    const { board } = pooled.problem;
    return (
      findOtherLineConnectSolution(toGrid(board), board.pairs, lines, {
        nodeLimit: solutionNodeLimit,
        hidesPairs: true,
      }).status === "found"
    );
  }).length;
}

if (Bun.argv.includes("--help")) {
  console.log(usage);
} else if (Bun.argv.includes("--worker")) {
  runWorker(Bun.argv.slice(Bun.argv.indexOf("--worker") + 1));
} else if (Bun.argv.includes("--verify")) {
  verifyPool();
} else {
  await generatePool();
}
