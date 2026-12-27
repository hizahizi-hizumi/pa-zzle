import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { gzipSync } from "node:zlib";
import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import {
  assessPackingPuzzleDifficulty,
  listPackingPuzzleCandidateConditions,
  type PackingPuzzleDifficulty,
  packingPuzzleLevelCombinations,
} from "@/games/packing-puzzle/difficulty";
import {
  analyzePackingPuzzleDifficulty,
  measurePackingPuzzleReadingWorkload,
  type PackingPuzzleDifficultyAnalysis,
} from "@/games/packing-puzzle/problem/difficulty-analysis";
import { tracePackingPuzzleHumanSolve } from "@/games/packing-puzzle/problem/generation/human-solver";
import {
  type PackingPuzzleTrialSpot,
  packingPuzzleTrialSpots,
  playPackingPuzzleByTrial,
} from "@/games/packing-puzzle/problem/generation/naive-solver";
import {
  createPackingPuzzleReadingBoard,
  hasCell,
  type PackingPuzzleReadingBoard,
} from "@/games/packing-puzzle/problem/generation/reading-board";
import {
  drawPackingPuzzleInitialRotations,
  generatePackingPuzzleCandidate,
} from "@/games/packing-puzzle/problem/generator";
import {
  createPackingPuzzleProblem,
  createPackingPuzzleSolution,
  PACKING_PUZZLE_GENERATOR_VERSION,
  type PackingPuzzleProblem,
  parsePackingPuzzleGrid,
} from "@/games/packing-puzzle/problem/problem";
import {
  listPackingPuzzlePoolEntries,
  type PackingPuzzleProblemPool,
  type PackingPuzzleProblemPoolEntry,
  toPackingPuzzlePooledProblem,
  toPackingPuzzlePoolIdentity,
} from "@/games/packing-puzzle/problem/problem-pool";
import { selectPackingPuzzleProblemForDifficulty } from "@/games/packing-puzzle/problem-selection";
import { createInitialPackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import { isPackingPuzzleSolved } from "@/games/packing-puzzle/puzzle/rules";
import {
  countPackingPuzzleOrientations,
  createPackingPuzzleShape,
  getPackingPuzzleRotationKey,
  type PackingPuzzleShape,
  rotatePackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";
import {
  dropPackingPuzzlePiece,
  tapPackingPuzzlePiece,
} from "@/games/packing-puzzle/puzzle/transitions";
import { createProblemSeededRandom } from "@/games/problem-seed";
import {
  arrangePackingPuzzles,
  describePackingPuzzleAppearance,
  isDuplicatePackingPuzzle,
  looksSimilarPackingPuzzle,
  type PackingPuzzleAppearance,
} from "./pool-arrangement";

const defaultPerLevel = 500;
/** 1つの流れで調べる候補の上限。要る見込み（最も多いレベル5の 8×8）の2倍ほど。 */
const candidateLimit = 500_000;

const usage = `Usage: bun run --cwd problem-pools generate packing-puzzle [options]

レベルと枠の広さの組（流れ）ごとに、生成条件（listPackingPuzzleCandidateConditions）を候補番号の順に巡回して候補を作り、
分析・分類する。流れごとに同じ数を、候補番号の順に採る。同じレベルの中で、枠が回転・裏返しで重なる候補と、枠が近くて
ほとんど同じ形のピースを使う候補は飛ばす。採った問題は、広さを順に回し、似た問題が続かないように並べる。

Options:
  --per-level <n>    レベルごとの問題数 (default: ${defaultPerLevel})
  --jobs <n>         並列ワーカー数 (default: 4)
  --block <n>        1つのワーカーに渡す候補数 (default: 250)
  --cache-dir <d>    調べた候補を流れごとに <d> へ追記し、あれば読んで続きから作る
  --deadline <s>     この秒数を過ぎたら新しい候補を流さず、調べた分を残して終える（終わっていなければ終了コード 3）
  --verify           生成せず、同梱の問題集の全問を答えの格子から確かめ直す。答えの数は生成と別の手順で数え、答えを
                     プレイ側の操作と判定に通し、分類・読みの量・始めの向き・重なり・並びを確かめ、分布を出す
  --naive <n>        --verify と一緒に使う。各レベルの先頭 n 問に素朴な解き方を3回ずつ当てる（検査 D1）`;

const outputPath = new URL(
  "../../frontend/src/games/packing-puzzle/problem/problem-pool.json",
  import.meta.url,
);

/** レベルの中で、枠の広さが同じ候補だけを番号の順に調べる流れ。流れどうしは枠が重ならないので、別々に進められる。 */
type Stream = {
  difficulty: PackingPuzzleDifficulty;
  sizeIndex: number;
  sizeCount: number;
  sizeLabel: string;
};

const streams: readonly Stream[] = difficultyLevels.flatMap(({ id }) => {
  const { frameSizes } = packingPuzzleLevelCombinations[id];
  return frameSizes.map(([shorter, longer], sizeIndex) => ({
    difficulty: id,
    sizeIndex,
    sizeCount: frameSizes.length,
    sizeLabel: `${shorter}x${longer}`,
  }));
});

/** 広さごとに同じ数。割り切れない分は狭い広さから1問ずつ足す。 */
function getStreamQuota(
  { sizeIndex, sizeCount }: Stream,
  perLevel: number,
): number {
  return (
    Math.floor(perLevel / sizeCount) +
    (sizeIndex < perLevel % sizeCount ? 1 : 0)
  );
}

/** 調べた候補。`index` は流れの中の番号。`grid` は、流れのレベルに分類された候補だけに持つ。 */
type Candidate = {
  index: number;
  milliseconds: number;
  outcome: string;
  grid?: string;
};

function readOption(name: string): string | undefined {
  const index = Bun.argv.indexOf(`--${name}`);
  return index >= 0 ? Bun.argv[index + 1] : undefined;
}

function readPositiveInteger(name: string, fallback: number): number {
  const value = Number(readOption(name) ?? fallback);
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`--${name} must be a positive integer`);
  }
  return value;
}

function describeOutcome(analysis: PackingPuzzleDifficultyAnalysis): string {
  if (analysis.status === "invalid") {
    return `invalid:${analysis.reason}`;
  }
  const assessment = assessPackingPuzzleDifficulty(analysis);
  return assessment.status === "classified"
    ? `level-${assessment.difficulty}`
    : assessment.status;
}

function evaluateCandidate(
  { difficulty, sizeIndex, sizeCount }: Stream,
  index: number,
): Candidate {
  const startedAt = performance.now();
  const number = index * sizeCount + sizeIndex;
  const conditions = listPackingPuzzleCandidateConditions(difficulty);
  const result = generatePackingPuzzleCandidate(
    `packing-puzzle-${difficulty}-${number}`,
    conditions[number % conditions.length]!,
  );
  const outcome =
    result.status === "rejected"
      ? `rejected:${result.reason}`
      : describeOutcome(result.difficultyAnalysis);
  return {
    index,
    milliseconds: performance.now() - startedAt,
    outcome,
    ...(result.status === "generated" &&
      outcome === `level-${difficulty}` && { grid: result.grid }),
  };
}

function runWorker([streamIndex, start, count]: readonly string[]): void {
  const stream = streams[Number(streamIndex)]!;
  const end = Number(start) + Number(count);
  for (let index = Number(start); index < end; index += 1) {
    console.log(JSON.stringify(evaluateCandidate(stream, index)));
  }
}

type Batch = { streamIndex: number; start: number; count: number };

async function runBatch({
  streamIndex,
  start,
  count,
}: Batch): Promise<Candidate[]> {
  const worker = Bun.spawn(
    [
      process.execPath,
      Bun.fileURLToPath(import.meta.url),
      "--worker",
      String(streamIndex),
      String(start),
      String(count),
    ],
    { stdout: "pipe", stderr: "inherit" },
  );
  const output = await new Response(worker.stdout).text();
  if ((await worker.exited) !== 0) {
    throw new Error(`Worker failed for stream ${streamIndex} from ${start}`);
  }
  return output
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as Candidate);
}

function getCachePath(cacheDirectory: string, stream: Stream): string {
  return `${cacheDirectory}/level-${stream.difficulty}-${stream.sizeLabel}.jsonl`;
}

/** 番号が 0 から途切れずに続く所までの候補。並列で調べた順に追記するので、読むときに番号で並べ直す。 */
function takeContiguous(candidates: Iterable<Candidate>): Candidate[] {
  const byIndex = new Map<number, Candidate>();
  for (const candidate of candidates) {
    byIndex.set(candidate.index, candidate);
  }
  const contiguous: Candidate[] = [];
  for (
    let candidate = byIndex.get(0);
    candidate;
    candidate = byIndex.get(contiguous.length)
  ) {
    contiguous.push(candidate);
  }
  return contiguous;
}

function readCache(
  cacheDirectory: string | undefined,
  stream: Stream,
): Candidate[] {
  if (cacheDirectory === undefined) {
    return [];
  }
  const path = getCachePath(cacheDirectory, stream);
  if (!existsSync(path)) {
    return [];
  }
  const text = readFileSync(path, "utf8");
  // 書いている途中で止まると最後の行が欠けるので、改行で終わった行だけを使い、欠けた行を消しておく。
  const complete = text.slice(0, text.lastIndexOf("\n") + 1);
  if (complete.length < text.length) {
    writeFileSync(path, complete);
  }
  return takeContiguous(
    complete
      .split("\n")
      .filter((line) => line.length > 0)
      .map((line) => JSON.parse(line) as Candidate),
  );
}

type StreamSelection = {
  chosen: PackingPuzzleAppearance[];
  scannedCount: number;
  duplicateCount: number;
};

function selectProblems(
  candidates: readonly Candidate[],
  quota: number,
): StreamSelection {
  const chosen: PackingPuzzleAppearance[] = [];
  let scannedCount = 0;
  let duplicateCount = 0;
  for (const { grid } of candidates) {
    if (chosen.length >= quota) {
      break;
    }
    scannedCount += 1;
    if (grid === undefined) {
      continue;
    }
    const appearance = describePackingPuzzleAppearance(grid);
    if (chosen.some((other) => isDuplicatePackingPuzzle(appearance, other))) {
      duplicateCount += 1;
    } else {
      chosen.push(appearance);
    }
  }
  return { chosen, scannedCount, duplicateCount };
}

function toPoolEntry(grid: string): PackingPuzzleProblemPoolEntry {
  const workload = measurePackingPuzzleReadingWorkload(grid);
  if (workload === null) {
    throw new Error(`${grid}: cannot be analyzed`);
  }
  return [
    grid,
    drawPackingPuzzleInitialRotations(grid).join(""),
    workload.lookaheadStepCount,
    workload.imaginedPlacementCount,
  ];
}

/** 1問を1行にして、差分を読みやすくする。 */
function formatPoolJson({
  generatorVersion,
  levels,
}: PackingPuzzleProblemPool): string {
  const formattedLevels = difficultyLevels
    .map(
      ({ id }) =>
        `    "${id}": [\n${levels[id]
          .map((entry) => `      ${JSON.stringify(entry)}`)
          .join(",\n")}\n    ]`,
    )
    .join(",\n");
  return `{\n  "generatorVersion": ${JSON.stringify(generatorVersion)},\n  "levels": {\n${formattedLevels}\n  }\n}\n`;
}

function planBatches(
  candidatesByStream: readonly (readonly Candidate[])[],
  selections: readonly StreamSelection[],
  perLevel: number,
  block: number,
  jobs: number,
): Batch[] {
  return streams.flatMap((stream, streamIndex) => {
    const { chosen } = selections[streamIndex]!;
    const { length: checkedCount } = candidatesByStream[streamIndex]!;
    const needed = getStreamQuota(stream, perLevel) - chosen.length;
    if (needed <= 0) {
      return [];
    }
    if (checkedCount >= candidateLimit) {
      throw new Error(
        `L${stream.difficulty} ${stream.sizeLabel}: ${candidateLimit} candidates are not enough`,
      );
    }
    const rate = Math.max(chosen.length, 1) / Math.max(checkedCount, 1);
    const count = Math.min(
      Math.max(Math.ceil((needed / rate) * 1.05), block),
      block * jobs * 4,
      candidateLimit - checkedCount,
    );
    return Array.from(
      { length: Math.ceil(count / block) },
      (_, batchIndex) => ({
        streamIndex,
        start: checkedCount + batchIndex * block,
        count: block,
      }),
    );
  });
}

async function generatePool(): Promise<void> {
  const perLevel = readPositiveInteger("per-level", defaultPerLevel);
  const jobs = readPositiveInteger("jobs", 4);
  const block = readPositiveInteger("block", 250);
  const deadlineSeconds = readOption("deadline");
  const startedAt = performance.now();
  const deadline =
    deadlineSeconds === undefined
      ? Number.POSITIVE_INFINITY
      : startedAt + Number(deadlineSeconds) * 1000;
  const cacheDirectory = readOption("cache-dir");
  if (cacheDirectory !== undefined) {
    mkdirSync(cacheDirectory, { recursive: true });
  }
  const candidatesByStream = streams.map((stream) =>
    readCache(cacheDirectory, stream),
  );

  let selections: StreamSelection[];
  while (true) {
    selections = streams.map((stream, streamIndex) =>
      selectProblems(
        candidatesByStream[streamIndex]!,
        getStreamQuota(stream, perLevel),
      ),
    );
    const progress = streams
      .map(
        (stream, streamIndex) =>
          `L${stream.difficulty} ${stream.sizeLabel} ${selections[streamIndex]!.chosen.length}/${getStreamQuota(stream, perLevel)}`,
      )
      .join("、");
    const batches = planBatches(
      candidatesByStream,
      selections,
      perLevel,
      block,
      jobs,
    );
    if (batches.length === 0) {
      break;
    }
    if (performance.now() > deadline) {
      console.log(`期限を過ぎたので止める: ${progress}`);
      process.exit(3);
    }
    const queue = [...batches];
    await Promise.all(
      Array.from({ length: jobs }, async () => {
        for (let batch = queue.shift(); batch; batch = queue.shift()) {
          const candidates = await runBatch(batch);
          candidatesByStream[batch.streamIndex]!.push(...candidates);
          if (cacheDirectory !== undefined) {
            appendFileSync(
              getCachePath(cacheDirectory, streams[batch.streamIndex]!),
              `${candidates.map((candidate) => JSON.stringify(candidate)).join("\n")}\n`,
            );
          }
          if (performance.now() > deadline) {
            queue.length = 0;
          }
        }
      }),
    );
    candidatesByStream.forEach((candidates, streamIndex) => {
      candidatesByStream[streamIndex] = takeContiguous(candidates);
    });
    console.log(
      `${((performance.now() - startedAt) / 1000).toFixed(0)}秒: ${progress}`,
    );
  }

  const levels = Object.fromEntries(
    difficultyLevels.map(({ id }) => [
      id,
      arrangePackingPuzzles(
        streams.flatMap(({ difficulty }, streamIndex) =>
          difficulty === id ? [selections[streamIndex]!.chosen] : [],
        ),
      ).map(({ grid }) => toPoolEntry(grid)),
    ]),
  ) as unknown as PackingPuzzleProblemPool["levels"];
  writeFileSync(
    outputPath,
    formatPoolJson({
      generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
      levels,
    }),
  );
  printYields(candidatesByStream, selections);
}

function quantile(sortedValues: readonly number[], ratio: number): number {
  return (
    sortedValues[Math.floor((sortedValues.length - 1) * ratio)] ?? Number.NaN
  );
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const sorted = values.toSorted((first, second) => first - second);
  return `${[0.1, 0.5, 0.9].map((ratio) => formatNumber(quantile(sorted, ratio))).join("/")} (${formatNumber(quantile(sorted, 0))}〜${formatNumber(quantile(sorted, 1))})`;
}

function countBy<T>(values: readonly T[], keyOf: (value: T) => string): string {
  const counts = new Map<string, number>();
  for (const value of values) {
    const key = keyOf(value);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts]
    .toSorted(([first], [second]) =>
      first.localeCompare(second, undefined, { numeric: true }),
    )
    .map(([key, count]) => `${key} ${count}`)
    .join("、");
}

function printYields(
  candidatesByStream: readonly (readonly Candidate[])[],
  selections: readonly StreamSelection[],
): void {
  console.log("\n## 収率（採り終えた候補まで。E1）");
  console.log(
    "| L | 枠 | 採った | 見た候補 | 割合 | 重なりで飛ばした | CPU 秒 | 1候補 p50 / p95 / 最大 ms | 内訳 |",
  );
  console.log("|---|---|---|---|---|---|---|---|---|");
  streams.forEach(({ difficulty, sizeLabel }, streamIndex) => {
    const { chosen, scannedCount, duplicateCount } = selections[streamIndex]!;
    const scanned = candidatesByStream[streamIndex]!.slice(0, scannedCount);
    const milliseconds = scanned
      .map((candidate) => candidate.milliseconds)
      .toSorted((first, second) => first - second);
    const seconds = milliseconds.reduce((sum, value) => sum + value, 0) / 1000;
    console.log(
      `| ${difficulty} | ${sizeLabel} | ${chosen.length} | ${scannedCount} | ${((chosen.length / scannedCount) * 100).toFixed(2)}% | ${duplicateCount} | ${seconds.toFixed(0)} | ${[0.5, 0.95, 1].map((ratio) => quantile(milliseconds, ratio).toFixed(1)).join(" / ")} | ${countBy(scanned, ({ outcome }) => outcome)} |`,
    );
  });
}

type AnalyzedProblem = {
  entry: PackingPuzzleProblemPoolEntry;
  appearance: PackingPuzzleAppearance;
  analysis: Extract<PackingPuzzleDifficultyAnalysis, { status: "analyzed" }>;
};

const featureColumns = [
  ["ピース", ({ analysis }) => analysis.scale.pieceCount],
  ["マス", ({ analysis }) => analysis.scale.openCellCount],
  [
    "見て分からない所の数",
    ({ analysis }) => analysis.reading.lookaheadStepCount,
  ],
  ["2個先以上の所の数", ({ analysis }) => analysis.reading.followStepCount],
  ["重さの最大", ({ analysis }) => analysis.reading.heaviestSpotWeight],
  ["重さの合計", ({ analysis }) => analysis.reading.imaginedPlacementCount],
  ["狭い所の候補", ({ analysis }) => analysis.reading.widestSpotCandidateCount],
  ["一目で決まる割合", ({ analysis }) => analysis.reading.glanceRatio],
  ["最も深い読みまで", ({ analysis }) => analysis.reading.settledBeforeDeepest],
  [
    "誤り ÷ ピース",
    ({ analysis }) => analysis.expectedMistakeCount / analysis.scale.pieceCount,
  ],
  [
    "回す回数",
    ({ entry }) => toPackingPuzzlePooledProblem(entry).workload.rotationCount,
  ],
] as const satisfies readonly (readonly [
  string,
  (problem: AnalyzedProblem) => number,
])[];

function printFeatureTable(
  rows: ReadonlyMap<string, readonly AnalyzedProblem[]>,
): void {
  console.log(
    `| | 件数 | ${featureColumns.map(([label]) => label).join(" | ")} |`,
  );
  console.log(`|---|---|${featureColumns.map(() => "---").join("|")}|`);
  for (const [label, problems] of rows) {
    console.log(
      `| ${label} | ${problems.length} | ${featureColumns
        .map(([, getValue]) => describeDistribution(problems.map(getValue)))
        .join(" | ")} |`,
    );
  }
}

function groupBy<T>(
  values: readonly T[],
  keyOf: (value: T) => string,
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const value of values) {
    const key = keyOf(value);
    groups.set(key, [...(groups.get(key) ?? []), value]);
  }
  return new Map(
    [...groups].toSorted(([first], [second]) => first.localeCompare(second)),
  );
}

function toRanks(values: readonly number[]): number[] {
  const sorted = values.toSorted((first, second) => first - second);
  return values.map(
    (value) => (sorted.indexOf(value) + sorted.lastIndexOf(value)) / 2,
  );
}

/** 順位相関（Spearman）。 */
function correlate(
  first: readonly number[],
  second: readonly number[],
): number {
  const ranks = [toRanks(first), toRanks(second)] as const;
  const middle = (first.length - 1) / 2;
  let covariance = 0;
  let firstVariance = 0;
  let secondVariance = 0;
  for (let index = 0; index < first.length; index += 1) {
    const left = ranks[0][index]! - middle;
    const right = ranks[1][index]! - middle;
    covariance += left * right;
    firstVariance += left * left;
    secondVariance += right * right;
  }
  return firstVariance === 0 || secondVariance === 0
    ? Number.NaN
    : covariance / Math.sqrt(firstVariance * secondVariance);
}

/** 無作為に選んだ上のレベルの1問が、下のレベルの1問より大きい割合。同じ値は半分と数える。 */
function measureAboveRatio(
  lower: readonly number[],
  upper: readonly number[],
): number {
  let above = 0;
  for (const high of upper) {
    for (const low of lower) {
      above += high > low ? 1 : high === low ? 0.5 : 0;
    }
  }
  return above / (lower.length * upper.length);
}

/**
 * 答えの数を2つまで、生成とは別の手順で数える。左上から最初の空きマスを、残りのピースのどれかの先頭のマスで埋めていき、
 * 空きの広さや候補の少なさを使った枝刈りをしない。
 */
function countSolutionsInReadingOrder({
  frame: { rowCount, columnCount, openCells },
  pieces,
}: PackingPuzzleProblem): number {
  const orientationsByPiece = pieces.map((shape) =>
    Array.from(
      { length: countPackingPuzzleOrientations(shape) },
      (_, quarterTurns) => {
        const { cells } = rotatePackingPuzzleShape(shape, quarterTurns);
        const [head] = cells;
        return cells.map(({ row, column }) => ({
          row: row - head!.row,
          column: column - head!.column,
        }));
      },
    ),
  );
  const open = [...openCells];
  const used = pieces.map(() => false);
  let solutionCount = 0;

  function fill(from: number): void {
    const head = open.indexOf(true, from);
    if (head < 0) {
      solutionCount += 1;
      return;
    }
    const headRow = Math.floor(head / columnCount);
    const headColumn = head % columnCount;
    for (const [pieceIndex, orientations] of orientationsByPiece.entries()) {
      if (used[pieceIndex]) {
        continue;
      }
      for (const cells of orientations) {
        const fits = cells.every(({ row, column }) => {
          const targetColumn = headColumn + column;
          return (
            headRow + row < rowCount &&
            targetColumn >= 0 &&
            targetColumn < columnCount &&
            open[head + row * columnCount + column]
          );
        });
        if (!fits) {
          continue;
        }
        used[pieceIndex] = true;
        for (const { row, column } of cells) {
          open[head + row * columnCount + column] = false;
        }
        fill(head + 1);
        for (const { row, column } of cells) {
          open[head + row * columnCount + column] = true;
        }
        used[pieceIndex] = false;
        if (solutionCount >= 2) {
          return;
        }
      }
    }
  }

  fill(0);
  return solutionCount;
}

/** 手元から、答えのとおりに回して置く操作を通し、プレイ側の判定で完成するか。 */
function completesByPlaying(entry: PackingPuzzleProblemPoolEntry): boolean {
  const identity = toPackingPuzzlePoolIdentity(entry);
  const problem = createPackingPuzzleProblem(identity);
  let state = createInitialPackingPuzzleState(problem);
  createPackingPuzzleSolution(identity).forEach(
    ({ rotation, position }, pieceIndex) => {
      for (let turn = 0; turn < rotation; turn += 1) {
        state = tapPackingPuzzlePiece(problem, state, pieceIndex);
      }
      state = dropPackingPuzzlePiece(problem, state, pieceIndex, position!);
    },
  );
  return isPackingPuzzleSolved(problem, state);
}

/** 記号が左上から A, B, … の順に出るか。 */
function isLetteredInReadingOrder(grid: string): boolean {
  const letters = [...new Set(grid.replace(/[#/]/g, ""))].join("");
  return letters === [...letters].toSorted().join("");
}

function listEntryFailures(
  id: PackingPuzzleDifficulty,
  entry: PackingPuzzleProblemPoolEntry,
  analysis: PackingPuzzleDifficultyAnalysis,
): string[] {
  const [grid, initialRotations, lookaheadStepCount, imaginedPlacementCount] =
    entry;
  const outcome = describeOutcome(analysis);
  const checks = [
    ["記号が左上から出た順に付いていない", isLetteredInReadingOrder(grid)],
    [
      "答えが1つでない",
      countSolutionsInReadingOrder(
        createPackingPuzzleProblem(toPackingPuzzlePoolIdentity(entry)),
      ) === 1,
    ],
    ["答えのとおりに操作しても完成しない", completesByPlaying(entry)],
    [
      "始めの向きが引き直した値と違う",
      drawPackingPuzzleInitialRotations(grid).join("") === initialRotations,
    ],
    [`分類し直すと ${outcome}`, outcome === `level-${id}`],
    [
      "読みの量が測り直した値と違う",
      analysis.status === "analyzed" &&
        analysis.reading.lookaheadStepCount === lookaheadStepCount &&
        analysis.reading.imaginedPlacementCount === imaginedPlacementCount,
    ],
  ] as const;
  return checks.flatMap(([message, passes]) =>
    passes ? [] : [`L${id} ${grid}: ${message}`],
  );
}

/** 解く手順の指紋。読みの段と、そこで決まるピースの形を、決まる順に並べる。枠や置き場所の違いは入れない。 */
function describeSolvingOrder(grid: string): string {
  const board = createPackingPuzzleReadingBoard(parsePackingPuzzleGrid(grid));
  return tracePackingPuzzleHumanSolve(board)
    .steps.map(({ depth, spots }) => {
      const shapeKeys = spots.map(({ placement }) =>
        getPackingPuzzleRotationKey(getPlacementShape(board, placement)),
      );
      return `${depth}:${shapeKeys.toSorted().join(",")}`;
    })
    .join("|");
}

function getPlacementShape(
  {
    rowCount,
    columnCount,
    placementLows,
    placementHighs,
  }: PackingPuzzleReadingBoard,
  placement: number,
): PackingPuzzleShape {
  return createPackingPuzzleShape(
    Array.from({ length: rowCount * columnCount }, (_, cell) => cell)
      .filter((cell) =>
        hasCell(placementLows[placement]!, placementHighs[placement]!, cell),
      )
      .map((cell) => ({
        row: Math.floor(cell / columnCount),
        column: cell % columnCount,
      })),
  );
}

/** 同じレベルの全部の組を見て、枠の数・重なり・並びを確かめ、続く問題の似かたを出す。 */
function listLevelFailures(
  id: PackingPuzzleDifficulty,
  problems: readonly PackingPuzzleAppearance[],
): string[] {
  const failures: string[] = [];
  const levelStreams = streams.filter(({ difficulty }) => difficulty === id);
  for (const stream of levelStreams) {
    const count = problems.filter(
      ({ sizeKey }) => sizeKey === stream.sizeLabel,
    ).length;
    if (count !== getStreamQuota(stream, defaultPerLevel)) {
      failures.push(`L${id} ${stream.sizeLabel}: ${count}問`);
    }
  }
  if (
    problems.some(
      ({ sizeKey }, index) =>
        sizeKey !== levelStreams[index % levelStreams.length]!.sizeLabel,
    )
  ) {
    failures.push(`L${id}: 広さを順に回していない`);
  }
  const duplicateCount = problems.reduce(
    (count, problem, index) =>
      count +
      problems
        .slice(index + 1)
        .filter((other) => isDuplicatePackingPuzzle(problem, other)).length,
    0,
  );
  if (duplicateCount > 0) {
    failures.push(
      `L${id}: 枠が重なるか、ほとんど同じ問題の組 ${duplicateCount}`,
    );
  }
  const similarCount = problems.filter(
    (problem, index) =>
      index > 0 && looksSimilarPackingPuzzle(problem, problems[index - 1]!),
  ).length;
  const solvingOrders = problems.map(({ grid }) => describeSolvingOrder(grid));
  console.log(
    `L${id}: ${problems.length}問、重なる組 ${duplicateCount}、解く手順の指紋がほかと同じ ${solvingOrders.length - new Set(solvingOrders).size}問、直前の問題と似ている ${similarCount}問、除いたマス ${countBy(problems, ({ closedCellCount }) => String(closedCellCount))}、穴 ${countBy(problems, ({ holeCount }) => String(holeCount))}`,
  );
  return failures;
}

function transformGrid(grid: string, mirrored: boolean): string {
  const rows = grid.split("/");
  return mirrored
    ? rows.map((row) => [...row].reverse().join("")).join("/")
    : Array.from({ length: rows[0]!.length }, (_, column) =>
        rows
          .map((row) => row[column])
          .reverse()
          .join(""),
      ).join("/");
}

function printLevelDifferences(
  problemsByLevel: ReadonlyMap<
    PackingPuzzleDifficulty,
    readonly AnalyzedProblem[]
  >,
): void {
  console.log("\n## 採った問題の特徴（10/50/90 と最小〜最大。B1・C1・C3）");
  printFeatureTable(
    new Map([...problemsByLevel].map(([id, problems]) => [`L${id}`, problems])),
  );
  console.log("\n## 枠の広さごと（B2・C2）");
  printFeatureTable(
    groupBy(
      [...problemsByLevel].flatMap(([id, problems]) =>
        problems.map((problem) => ({ id, problem })),
      ),
      ({ id, problem }) => `L${id} ${problem.appearance.sizeKey}`,
    )
      .entries()
      .reduce(
        (tables, [label, rows]) =>
          tables.set(
            label,
            rows.map(({ problem }) => problem),
          ),
        new Map<string, AnalyzedProblem[]>(),
      ),
  );
  console.log("\n## 並びの前半と後半（E2）");
  printFeatureTable(
    new Map(
      [...problemsByLevel].flatMap(([id, problems]) => {
        const middle = Math.floor(problems.length / 2);
        return [
          [`L${id} 前半`, problems.slice(0, middle)],
          [`L${id} 後半`, problems.slice(middle)],
        ] as const;
      }),
    ),
  );

  console.log("\n## 上のレベルの1問が、下のレベルの1問より上になる割合（B1）");
  const levels = [...problemsByLevel];
  const comparedFeatures = featureColumns.filter(([label]) =>
    ["重さの最大", "重さの合計", "誤り ÷ ピース"].includes(label),
  );
  levels.slice(1).forEach(([id, upper], index) => {
    const [lowerId, lower] = levels[index]!;
    console.log(
      `L${lowerId} < L${id}: ${comparedFeatures
        .map(
          ([label, getValue]) =>
            `${label} ${measureAboveRatio(lower.map(getValue), upper.map(getValue)).toFixed(2)}`,
        )
        .join("、")}`,
    );
  });

  console.log("\n## レベルの中の順位相関（A5・B4）");
  const all = levels.flatMap(([id, problems]) =>
    problems.map((problem) => ({ level: Number(id), problem })),
  );
  console.log(
    `レベルとマスの数: ${correlate(
      all.map(({ level }) => level),
      all.map(({ problem }) => problem.analysis.scale.openCellCount),
    ).toFixed(2)}`,
  );
  const correlatedLabels = [
    ["重さの最大", "ピース"],
    ["誤り ÷ ピース", "ピース"],
    ["重さの最大", "誤り ÷ ピース"],
    ["重さの合計", "ピース"],
    ["重さの合計", "誤り ÷ ピース"],
    ["重さの合計", "見て分からない所の数"],
    ["見て分からない所の数", "ピース"],
  ] as const;
  const columns = new Map<string, (problem: AnalyzedProblem) => number>(
    featureColumns,
  );
  for (const [id, problems] of levels) {
    console.log(
      `L${id}: ${correlatedLabels
        .map(
          ([first, second]) =>
            `${first}-${second} ${correlate(problems.map(columns.get(first)!), problems.map(columns.get(second)!)).toFixed(2)}`,
        )
        .join("、")}`,
    );
  }
}

/** `attentivePackingPuzzleReaders` と同じ並び。 */
const attentiveReaderLabels = [
  "通るマス",
  "1個分の空き",
  "両方",
  "見落とさない人 + 通るマス",
  "見落とさない人 + 1個分の空き",
  "見落とさない人 + 両方",
] as const;

/** 盤面とピースを見比べて分かることまで使って読むと、要る読みが浅くなる問題（A3）。 */
function printAttentiveSensitivity(
  problemsByLevel: ReadonlyMap<
    PackingPuzzleDifficulty,
    readonly AnalyzedProblem[]
  >,
): void {
  console.log(
    "\n## どの置き場所も通るマスと、1個分の空きの形まで使って読む（A3）",
  );
  for (const [id, problems] of problemsByLevel) {
    const readings = problems.map(({ analysis }) => ({
      deepest: analysis.reading.deepestReading,
      attentive: analysis.readAttentively(),
    }));
    console.log(
      `L${id}: 要る読みが浅くなる ${attentiveReaderLabels
        .map((label, readerIndex) => {
          const { length } = readings.filter(
            ({ deepest, attentive }) =>
              (attentive[readerIndex]?.deepestReading ?? deepest) < deepest,
          );
          return `${label} ${length}問`;
        })
        .join("、")}`,
    );
  }
}

/** 枠を回す・裏返すだけで、分類が変わる問題（A3）。 */
function printOrientationSensitivity(
  problemsByLevel: ReadonlyMap<
    PackingPuzzleDifficulty,
    readonly AnalyzedProblem[]
  >,
): void {
  console.log("\n## 枠の向きを変えて分類し直す（A3）");
  for (const [id, problems] of problemsByLevel) {
    const changed = [false, true].map((mirrored) =>
      problems
        .map(({ appearance }) =>
          describeOutcome(
            analyzePackingPuzzleDifficulty(
              parsePackingPuzzleGrid(transformGrid(appearance.grid, mirrored)),
            ),
          ),
        )
        .filter((outcome) => outcome !== `level-${id}`),
    );
    console.log(
      `L${id}: 90度回転 ${countBy(changed[0]!, (outcome) => outcome) || "変わらない"} / 裏返し ${countBy(changed[1]!, (outcome) => outcome) || "変わらない"}`,
    );
  }
}

const trialAttemptCount = 3;
const trialPlaceLimitRatio = 20;

const trialSpotLabels = {
  narrowest: "候補が最も少ない所",
  nook: "くぼみ・角",
  first: "左上から",
  random: "でたらめな所",
} as const satisfies Record<PackingPuzzleTrialSpot, string>;

function printTrials(
  problemsByLevel: ReadonlyMap<
    PackingPuzzleDifficulty,
    readonly AnalyzedProblem[]
  >,
  problemCount: number,
): void {
  console.log(
    `\n## 素朴な解き方（D1。各レベルの先頭 ${problemCount}問 × ${trialAttemptCount}回。ピースの数の ${trialPlaceLimitRatio}倍で打ち切り）`,
  );
  console.log(
    "| 置く所の選び方 | L | ピースの 5倍 / 10倍 / 20倍 以内に解けた割合 | 置いた数 ÷ ピース（打ち切りは上限とみなす） | 戻した数 |",
  );
  console.log("|---|---|---|---|---|");
  for (const spot of packingPuzzleTrialSpots) {
    for (const [id, problems] of problemsByLevel) {
      const results = problems
        .slice(0, problemCount)
        .flatMap(({ appearance: { grid } }) => {
          const board = createPackingPuzzleReadingBoard(
            parsePackingPuzzleGrid(grid),
          );
          return Array.from({ length: trialAttemptCount }, (_, attempt) => {
            const result = playPackingPuzzleByTrial(
              board,
              spot,
              createProblemSeededRandom(`trial-${grid}-${spot}-${attempt}`),
              board.pieceCount * trialPlaceLimitRatio,
            );
            return {
              ...result,
              placeRatio: Math.min(
                result.placeCount / board.pieceCount,
                trialPlaceLimitRatio,
              ),
            };
          });
        });
      const solvedWithin = [5, 10, 20].map((ratio) =>
        (
          results.filter(
            ({ solved, placeRatio }) => solved && placeRatio <= ratio,
          ).length / results.length
        ).toFixed(2),
      );
      console.log(
        `| ${trialSpotLabels[spot]} | ${id} | ${solvedWithin.join(" / ")} | ${describeDistribution(results.map(({ placeRatio }) => placeRatio))} | ${describeDistribution(results.map(({ returnCount }) => returnCount))} |`,
      );
    }
  }
}

function printCosts(): void {
  const json = readFileSync(outputPath);
  console.log(
    `\n問題集: ${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト`,
  );
  const milliseconds = difficultyLevels.flatMap(({ id }) =>
    Array.from({ length: 200 }, (_, attempt) => {
      const startedAt = performance.now();
      selectPackingPuzzleProblemForDifficulty(id, `verify-${attempt}`);
      return performance.now() - startedAt;
    }),
  );
  console.log(`選んで復元する時間: ${describeDistribution(milliseconds)} ms`);
}

function verifyPool(): void {
  const startedAt = performance.now();
  const failures: string[] = [];
  const problemsByLevel = new Map<PackingPuzzleDifficulty, AnalyzedProblem[]>();
  for (const { id } of difficultyLevels) {
    const analyzed: AnalyzedProblem[] = [];
    for (const entry of listPackingPuzzlePoolEntries(id)) {
      const analysis = analyzePackingPuzzleDifficulty(
        parsePackingPuzzleGrid(entry[0]),
      );
      failures.push(...listEntryFailures(id, entry, analysis));
      if (analysis.status === "analyzed") {
        analyzed.push({
          entry,
          analysis,
          appearance: describePackingPuzzleAppearance(entry[0]),
        });
      }
    }
    problemsByLevel.set(id, analyzed);
    failures.push(
      ...listLevelFailures(
        id,
        analyzed.map(({ appearance }) => appearance),
      ),
    );
  }

  const problemIds = difficultyLevels.flatMap(({ id }) =>
    listPackingPuzzlePoolEntries(id).map((entry) =>
      createProblemId(toPackingPuzzlePoolIdentity(entry)),
    ),
  );
  if (new Set(problemIds).size !== problemIds.length) {
    failures.push("同じ問題 ID がある");
  }

  printLevelDifferences(problemsByLevel);
  printAttentiveSensitivity(problemsByLevel);
  printOrientationSensitivity(problemsByLevel);
  const trialProblemCount = readOption("naive");
  if (trialProblemCount !== undefined) {
    printTrials(problemsByLevel, Number(trialProblemCount));
  }
  printCosts();
  console.log(
    `確かめた時間 ${((performance.now() - startedAt) / 1000).toFixed(1)} 秒`,
  );
  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log(`--verify: ${problemIds.length}問、不一致 0 件`);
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
