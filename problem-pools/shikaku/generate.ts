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
import { createProblemSeededRandom } from "@/games/problem-seed";
import {
  assessShikakuDifficulty,
  listShikakuGenerationConditions,
  type ShikakuDifficulty,
  shikakuLevelCombinations,
} from "@/games/shikaku/difficulty";
import {
  analyzeShikakuDifficulty,
  createShikakuSolveWorkload,
  type ShikakuDifficultyAnalysis,
} from "@/games/shikaku/problem/difficulty-analysis";
import { measureShikakuGuessUndoAverage } from "@/games/shikaku/problem/generation/guess-undo";
import { traceShikakuHumanSolve } from "@/games/shikaku/problem/generation/human-solver";
import {
  playShikakuNaively,
  shikakuNaiveStrategies,
} from "@/games/shikaku/problem/generation/naive-solver";
import { createShikakuReadingBoard } from "@/games/shikaku/problem/generation/reading-board";
import { generateShikakuProblem } from "@/games/shikaku/problem/generator";
import {
  SHIKAKU_GENERATOR_VERSION,
  type ShikakuProblem,
  type ShikakuProblemIdentity,
} from "@/games/shikaku/problem/problem";
import {
  decodeShikakuPoolProblem,
  encodeShikakuPoolBoard,
  listShikakuPoolEntries,
  type ShikakuProblemPool,
  type ShikakuProblemPoolEntry,
  toShikakuPoolEntry,
  toShikakuPooledProblem,
  toShikakuPoolIdentity,
} from "@/games/shikaku/problem/problem-pool";
import { selectShikakuProblemForDifficulty } from "@/games/shikaku/problem-selection";
import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";
import { isShikakuSolved } from "@/games/shikaku/puzzle/rules";

const defaultPerLevel = 500;
const candidatesPerLevel = 1_000_000;

/** 盤の大きさが2種類でも、候補番号がほかのレベルと重ならない数にする。 */
const maximumCandidatesPerStream = {
  "1": 100_000,
  "2": 100_000,
  "3": 100_000,
  "4": 100_000,
  "5": 1_000_000,
} as const satisfies Record<ShikakuDifficulty, number>;

/**
 * 基本の読みを使い切り、止まった所だけ当てずっぽうする人が、1問あたり平均で戻す回数の下限。
 * 乱数で動く量なので、レベルの分類には使わず、問題集に採るかだけを決める。
 */
const minimumGuessUndoAverage: Partial<Record<ShikakuDifficulty, number>> = {
  "5": 2,
};
const nearSolutionRatio = 0.7;

const usage = `Usage: bun run --cwd problem-pools generate shikaku [options]

レベルと盤の大きさごとの流れで、候補番号の順に生成条件（listShikakuGenerationConditions）を巡回して候補を作り、
分析・分類する。レベル 1 から順に、そのレベルに分類された候補を採る。ただし、レベル 5 で試し置きの戻しが少ない候補と、
答えの四角が（回転・反転でそろえて）問題集のどれかの問題と7割以上一致する候補は除く。大きさが2種類のレベルは半分ずつ採り、1問おきに並べる。

Options:
  --per-level <n>    レベルごとの問題数 (default: ${defaultPerLevel})
  --jobs <n>         並列ワーカー数 (default: 4)
  --block <n>        1つのワーカーに渡す候補数 (default: 1000)
  --cache-dir <d>    調べた候補を流れごとに <d> へ追記し、あれば読んで続きから作る
  --deadline <s>     この秒数を過ぎたら新しい候補を流さず、調べた分を残して終える（終わっていなければ終了コード 3）
  --verify           生成せず、同梱の問題集の全問を identity から作り直して盤面が同じかを確かめ、盤面から分析・分類し直して
                     レベルと作業の量が同じかを確かめ、並び・重複・近い問題・分布・大きさ・選択時間を出す
  --naive <n>        --verify と一緒に使う。各レベル n 問に素朴な解き方を3回ずつ当てる（検査 D1）
  --samples          代表・境界・最弱・最重の問題を、盤面と答えの格子で出す`;

const outputPath = new URL(
  "../../frontend/src/games/shikaku/problem/problem-pool.json",
  import.meta.url,
);

type AnalyzedShikaku = Extract<
  ShikakuDifficultyAnalysis,
  { status: "analyzed" }
>;

/** 同じレベルの、同じ盤の大きさの候補の流れ。`sizeIndex` は `shikakuLevelCombinations` の `boardSizes` の番号。 */
type Stream = { difficulty: ShikakuDifficulty; sizeIndex: number };

/** `outcome` は `rejected:<理由>`・分類の状態・`level-<n>` のどれか。盤面と答えは、その流れのレベルに当たった候補だけに持つ。 */
type Candidate = {
  position: number;
  milliseconds: number;
  outcome: string;
  board?: string;
  solution?: readonly ShikakuRectangle[];
  isEasyToGuess?: boolean;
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

const streams: readonly Stream[] = difficultyLevels.flatMap(
  ({ id: difficulty }) =>
    shikakuLevelCombinations[difficulty].boardSizes.map((_, sizeIndex) => ({
      difficulty,
      sizeIndex,
    })),
);

function getStreamKey({ difficulty, sizeIndex }: Stream): string {
  const { rows, columns } =
    shikakuLevelCombinations[difficulty].boardSizes[sizeIndex]!;
  return `L${difficulty}-${columns}x${rows}`;
}

function createIdentity(
  difficulty: ShikakuDifficulty,
  candidateIndex: number,
): ShikakuProblemIdentity {
  const conditions = listShikakuGenerationConditions(difficulty);
  return {
    generatorVersion: SHIKAKU_GENERATOR_VERSION,
    seed: String(Number(difficulty) * candidatesPerLevel + candidateIndex),
    conditions: conditions[candidateIndex % conditions.length]!,
  };
}

/** 生成条件は盤の大きさを1つおきに替えて並ぶので、流れの中の位置から候補の番号が決まる。 */
function createStreamIdentity(
  { difficulty, sizeIndex }: Stream,
  position: number,
): ShikakuProblemIdentity {
  const sizeCount = shikakuLevelCombinations[difficulty].boardSizes.length;
  return createIdentity(difficulty, position * sizeCount + sizeIndex);
}

function describeOutcome(analysis: ShikakuDifficultyAnalysis): string {
  const assessment = assessShikakuDifficulty(analysis);
  switch (assessment.status) {
    case "classified":
      return `level-${assessment.difficulty}`;
    case "out-of-range":
      return assessment.reason;
    default:
      return assessment.status;
  }
}

function isEasyToGuess(
  difficulty: ShikakuDifficulty,
  { seed }: ShikakuProblemIdentity,
  problem: ShikakuProblem,
): boolean {
  const minimum = minimumGuessUndoAverage[difficulty];
  return (
    minimum !== undefined &&
    measureShikakuGuessUndoAverage(problem, seed) < minimum
  );
}

function evaluateCandidate(stream: Stream, position: number): Candidate {
  const startedAt = performance.now();
  const identity = createStreamIdentity(stream, position);
  const result = generateShikakuProblem(identity);
  if (result.status === "rejected") {
    return {
      position,
      milliseconds: performance.now() - startedAt,
      outcome: `rejected:${result.reason}`,
    };
  }
  const analysis = analyzeShikakuDifficulty(result.problem);
  const outcome = describeOutcome(analysis);
  const isHit =
    analysis.status === "analyzed" && outcome === `level-${stream.difficulty}`;
  const details = isHit && {
    board: encodeShikakuPoolBoard(result.problem.board),
    solution: analysis.solution,
    isEasyToGuess: isEasyToGuess(stream.difficulty, identity, result.problem),
  };
  return {
    position,
    milliseconds: performance.now() - startedAt,
    outcome,
    ...details,
  };
}

function runWorker(args: readonly string[]): void {
  const [difficulty, sizeIndex, start, count] = args;
  const stream = {
    difficulty: difficulty as ShikakuDifficulty,
    sizeIndex: Number(sizeIndex),
  };
  const end = Number(start) + Number(count);
  for (let position = Number(start); position < end; position += 1) {
    console.log(JSON.stringify(evaluateCandidate(stream, position)));
  }
}

type Batch = { stream: Stream; start: number; count: number };

async function runBatch({ stream, start, count }: Batch): Promise<Candidate[]> {
  const worker = Bun.spawn(
    [
      process.execPath,
      Bun.fileURLToPath(import.meta.url),
      "--worker",
      stream.difficulty,
      String(stream.sizeIndex),
      String(start),
      String(count),
    ],
    { stdout: "pipe", stderr: "inherit" },
  );
  const output = await new Response(worker.stdout).text();
  if ((await worker.exited) !== 0) {
    throw new Error(`Worker failed for ${getStreamKey(stream)} from ${start}`);
  }
  return output
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as Candidate);
}

type BoardSize = { rows: number; columns: number };

/** 盤の大きさを変えない回転・反転（正方形は8通り、長方形は4通り）でそろえた、四角の表記の集合。 */
function listSymmetricRectangleKeys(
  { rows, columns }: BoardSize,
  rectangles: readonly ShikakuRectangle[],
): string[][] {
  function flipRows(rectangle: ShikakuRectangle): ShikakuRectangle {
    return {
      ...rectangle,
      top: rows - rectangle.top - rectangle.height,
    };
  }
  function flipColumns(rectangle: ShikakuRectangle): ShikakuRectangle {
    return {
      ...rectangle,
      left: columns - rectangle.left - rectangle.width,
    };
  }
  function transpose({
    top,
    left,
    height,
    width,
  }: ShikakuRectangle): ShikakuRectangle {
    return { top: left, left: top, height: width, width: height };
  }

  const bases =
    rows === columns ? [rectangles, rectangles.map(transpose)] : [rectangles];
  return bases
    .flatMap((base) => [base, base.map(flipRows)])
    .flatMap((base) => [base, base.map(flipColumns)])
    .map((variant) =>
      variant.map(
        ({ top, left, height, width }) => `${top}.${left}.${height}.${width}`,
      ),
    );
}

/** 答えの四角の一致。どちらかにある四角のうち、両方にある四角の割合（向きをそろえた最大）。 */
function getSolutionSimilarity(
  keys: ReadonlySet<string>,
  symmetricKeys: readonly (readonly string[])[],
): number {
  return Math.max(
    ...symmetricKeys.map((variant) => {
      const common = variant.filter((key) => keys.has(key)).length;
      return common / (keys.size + variant.length - common);
    }),
  );
}

type StreamSelection = {
  chosen: Candidate[];
  scannedCount: number;
  easyToGuessCount: number;
  nearCount: number;
};

/** レベル 1 から順に、流れごとに候補番号の順で、試し置きの戻しが足り、答えの近い問題がまだ無い候補を採る。 */
function selectProblems(
  candidatesByStream: ReadonlyMap<Stream, readonly Candidate[]>,
  perLevel: number,
): Map<Stream, StreamSelection> {
  const takenBySize = new Map<string, Set<string>[]>();
  const selections = new Map<Stream, StreamSelection>();
  for (const stream of streams) {
    const { boardSizes } = shikakuLevelCombinations[stream.difficulty];
    const quota = Math.floor(perLevel / boardSizes.length);
    const boardSize = boardSizes[stream.sizeIndex]!;
    const sizeKey = `${boardSize.rows}x${boardSize.columns}`;
    const taken = takenBySize.get(sizeKey) ?? [];
    takenBySize.set(sizeKey, taken);
    const selection: StreamSelection = {
      chosen: [],
      scannedCount: 0,
      easyToGuessCount: 0,
      nearCount: 0,
    };
    for (const candidate of candidatesByStream.get(stream) ?? []) {
      if (selection.chosen.length >= quota) {
        break;
      }
      selection.scannedCount += 1;
      if (!candidate.solution) {
        continue;
      }
      if (candidate.isEasyToGuess) {
        selection.easyToGuessCount += 1;
        continue;
      }
      const symmetricKeys = listSymmetricRectangleKeys(
        boardSize,
        candidate.solution,
      );
      if (
        taken.some(
          (keys) =>
            getSolutionSimilarity(keys, symmetricKeys) >= nearSolutionRatio,
        )
      ) {
        selection.nearCount += 1;
        continue;
      }
      taken.push(new Set(symmetricKeys[0]));
      selection.chosen.push(candidate);
    }
    selections.set(stream, selection);
  }
  return selections;
}

function takeContinuousCandidates(
  candidates: readonly Candidate[],
): Candidate[] {
  // 並列で調べた順に追記するので、位置が 0 から途切れずに続く所までを使う。
  const byPosition = new Map(
    candidates.map((candidate) => [candidate.position, candidate]),
  );
  const continuous: Candidate[] = [];
  for (
    let candidate = byPosition.get(0);
    candidate;
    candidate = byPosition.get(continuous.length)
  ) {
    continuous.push(candidate);
  }
  return continuous;
}

function readCache(
  cacheDirectory: string | undefined,
  stream: Stream,
): Candidate[] {
  const path = `${cacheDirectory}/${getStreamKey(stream)}.jsonl`;
  if (cacheDirectory === undefined || !existsSync(path)) {
    return [];
  }
  return takeContinuousCandidates(
    readFileSync(path, "utf8")
      .split("\n")
      .filter((line) => line.length > 0)
      .map((line) => JSON.parse(line) as Candidate),
  );
}

function quantile(sortedValues: readonly number[], ratio: number): number {
  const position = (sortedValues.length - 1) * ratio;
  const lower = sortedValues[Math.floor(position)] ?? Number.NaN;
  const upper = sortedValues[Math.ceil(position)] ?? Number.NaN;
  return lower + (upper - lower) * (position - Math.floor(position));
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const sorted = values.toSorted((left, right) => left - right);
  return `${[0.1, 0.5, 0.9].map((ratio) => formatNumber(quantile(sorted, ratio))).join("/")} (${formatNumber(sorted[0] ?? Number.NaN)}〜${formatNumber(sorted.at(-1) ?? Number.NaN)})`;
}

function countBy<T>(values: readonly T[], keyOf: (value: T) => string): string {
  const counts = new Map<string, number>();
  for (const value of values) {
    const key = keyOf(value);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, count]) => `${key} ${count}`)
    .join("、");
}

function printGenerationReport(
  candidatesByStream: ReadonlyMap<Stream, readonly Candidate[]>,
  selections: ReadonlyMap<Stream, StreamSelection>,
): void {
  console.log("\n## 収率（候補番号の順に、採り終えた位置まで。E1・A1）");
  console.log(
    "| 流れ | 採った | 見た候補 | 候補/問 | 内訳 | 戻しが少なく除いた | 近い問題で除いた | CPU 秒（和） | 1候補 平均 / p95 ms |",
  );
  console.log("|---|---|---|---|---|---|---|---|---|");
  for (const [
    stream,
    { chosen, scannedCount, easyToGuessCount, nearCount },
  ] of selections) {
    const scanned = (candidatesByStream.get(stream) ?? []).slice(
      0,
      scannedCount,
    );
    const milliseconds = scanned
      .map((candidate) => candidate.milliseconds)
      .sort((left, right) => left - right);
    const total = milliseconds.reduce((sum, value) => sum + value, 0);
    console.log(
      `| ${getStreamKey(stream)} | ${chosen.length} | ${scannedCount} | ${formatNumber(scannedCount / Math.max(chosen.length, 1))} | ${countBy(scanned, ({ outcome }) => outcome)} | ${easyToGuessCount} | ${nearCount} | ${(total / 1000).toFixed(0)} | ${formatNumber(total / Math.max(scannedCount, 1))} / ${formatNumber(quantile(milliseconds, 0.95))} |`,
    );
  }
}

/** 1問を1行にして、差分を読みやすくする。 */
function formatPoolJson(pool: ShikakuProblemPool): string {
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

function toPoolEntry(
  stream: Stream,
  { position, board }: Candidate,
): ShikakuProblemPoolEntry {
  const problem = decodeShikakuPoolProblem(board ?? "");
  const analysis = analyzeShikakuDifficulty(problem);
  if (analysis.status !== "analyzed") {
    throw new Error(`${board}: ${analysis.status}`);
  }
  return toShikakuPoolEntry(
    createStreamIdentity(stream, position),
    problem.board,
    createShikakuSolveWorkload(analysis),
  );
}

function arrangeLevel(
  difficulty: ShikakuDifficulty,
  selections: ReadonlyMap<Stream, StreamSelection>,
): ShikakuProblemPoolEntry[] {
  const entriesByStream = streams
    .filter((stream) => stream.difficulty === difficulty)
    .map((stream) =>
      (selections.get(stream)?.chosen ?? []).map((candidate) =>
        toPoolEntry(stream, candidate),
      ),
    );
  return (entriesByStream[0] ?? []).flatMap((_, position) =>
    entriesByStream.map((entries) => entries[position]!),
  );
}

async function generatePool(): Promise<void> {
  const perLevel = readPositiveInteger("per-level", defaultPerLevel);
  const jobs = readPositiveInteger("jobs", 4);
  const block = readPositiveInteger("block", 1000);
  const deadline =
    performance.now() +
    Number(readOption("deadline") ?? Number.POSITIVE_INFINITY) * 1000;
  const cacheDirectory = readOption("cache-dir");
  if (cacheDirectory !== undefined) {
    mkdirSync(cacheDirectory, { recursive: true });
  }
  const candidatesByStream = new Map(
    streams.map((stream) => [stream, readCache(cacheDirectory, stream)]),
  );
  const startedAt = performance.now();

  while (true) {
    const selections = selectProblems(candidatesByStream, perLevel);
    const batches: Batch[] = [];
    for (const [stream, { chosen, nearCount }] of selections) {
      const quota = Math.floor(
        perLevel /
          shikakuLevelCombinations[stream.difficulty].boardSizes.length,
      );
      if (chosen.length >= quota) {
        continue;
      }
      const start = candidatesByStream.get(stream)!.length;
      const maximumCandidateCount =
        maximumCandidatesPerStream[stream.difficulty];
      if (start >= maximumCandidateCount) {
        throw new Error(
          `${getStreamKey(stream)}: ${start} 候補で ${chosen.length}/${quota} 問しか採れない`,
        );
      }
      const rate = Math.max(chosen.length + nearCount, 1) / Math.max(start, 1);
      const needed = Math.ceil(((quota - chosen.length) / rate) * 1.1);
      const width = Math.min(
        Math.max(needed, block),
        block * jobs * 4,
        maximumCandidateCount - start,
      );
      for (let offset = 0; offset < width; offset += block) {
        batches.push({
          stream,
          start: start + offset,
          count: Math.min(block, width - offset),
        });
      }
    }
    const progress = [...selections]
      .map(
        ([stream, { chosen }]) =>
          `${getStreamKey(stream)} ${chosen.length}問/${candidatesByStream.get(stream)!.length}候補`,
      )
      .join("、");
    console.log(
      `${((performance.now() - startedAt) / 1000).toFixed(0)}秒: ${progress}`,
    );
    if (batches.length === 0) {
      break;
    }
    if (performance.now() > deadline) {
      console.log("期限を過ぎたので止める");
      process.exit(3);
    }

    const queue = [...batches];
    await Promise.all(
      Array.from({ length: jobs }, async () => {
        for (let batch = queue.shift(); batch; batch = queue.shift()) {
          const candidates = await runBatch(batch);
          candidatesByStream.get(batch.stream)!.push(...candidates);
          if (cacheDirectory !== undefined) {
            appendFileSync(
              `${cacheDirectory}/${getStreamKey(batch.stream)}.jsonl`,
              `${candidates.map((candidate) => JSON.stringify(candidate)).join("\n")}\n`,
            );
          }
          if (performance.now() > deadline) {
            queue.length = 0;
          }
        }
      }),
    );
    for (const [stream, candidates] of candidatesByStream) {
      candidatesByStream.set(stream, takeContinuousCandidates(candidates));
    }
  }

  const selections = selectProblems(candidatesByStream, perLevel);
  const pool: ShikakuProblemPool = {
    generatorVersion: SHIKAKU_GENERATOR_VERSION,
    levels: Object.fromEntries(
      difficultyLevels.map(({ id }) => [id, arrangeLevel(id, selections)]),
    ) as unknown as ShikakuProblemPool["levels"],
  };
  writeFileSync(outputPath, formatPoolJson(pool));
  printGenerationReport(candidatesByStream, selections);
}

type VerifiedProblem = {
  difficulty: ShikakuDifficulty;
  entry: ShikakuProblemPoolEntry;
  boardSize: BoardSize;
  analysis: AnalyzedShikaku;
};

const featureReaders = {
  マス: ({ scale }) => scale.rows * scale.columns,
  四角: ({ scale }) => scale.clueCount,
  先読み: ({ reading }) => reading.oneAheadCount + reading.deepLookaheadCount,
  "2手先以上": ({ reading }) => reading.deepLookaheadCount,
  "3手先": ({ reading }) => reading.threeAheadCount,
  終盤の先読み: ({ reading }) => reading.endgameLookaheadCount,
  重ねる読み: ({ reading }) => reading.heldReadingCount,
  置き方の平均: ({ scale }) => scale.averagePlacementCount,
  入口: ({ scale }) => scale.entryRatio,
  見つけにくさ: ({ reading }) => reading.narrowestLookaheadRatio,
  いちばん大きい数: ({ solution }) =>
    Math.max(...solution.map(({ height, width }) => height * width)),
  幅1の帯: ({ shape }) => shape.stripRatio,
  "2×2": ({ shape }) => shape.twoByTwoRatio,
  同じ寸法: ({ shape }) => shape.commonestSizeRatio,
  一意性の局面: ({ scale }) => scale.exactNodeCount,
} as const satisfies Record<string, (analysis: AnalyzedShikaku) => number>;

function groupBy<T>(
  values: readonly T[],
  keyOf: (value: T) => string,
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const value of values) {
    const key = keyOf(value);
    const group = groups.get(key);
    if (group) {
      group.push(value);
    } else {
      groups.set(key, [value]);
    }
  }
  return groups;
}

function printFeatureTable(
  title: string,
  problems: readonly VerifiedProblem[],
  keyOf: (problem: VerifiedProblem) => string,
): void {
  const labels = Object.keys(featureReaders);
  console.log(`\n## ${title}`);
  console.log(`| 組 | 件数 | ${labels.join(" | ")} |`);
  console.log(`|---|---|${labels.map(() => "---").join("|")}|`);
  for (const [key, group] of groupBy(problems, keyOf)) {
    console.log(
      `| ${key} | ${group.length} | ${Object.values(featureReaders)
        .map((read) =>
          describeDistribution(group.map(({ analysis }) => read(analysis))),
        )
        .join(" | ")} |`,
    );
  }
}

/** 順位相関（同じ値は平均の順位にする）。 */
function getRankCorrelation(
  one: readonly number[],
  other: readonly number[],
): number {
  function rank(values: readonly number[]): number[] {
    return values.map((value) => {
      const lowerCount = values.filter((each) => each < value).length;
      const sameCount = values.filter((each) => each === value).length;
      return lowerCount + (sameCount - 1) / 2;
    });
  }
  const oneRanks = rank(one);
  const otherRanks = rank(other);
  const mean = (one.length - 1) / 2;
  let product = 0;
  let oneSquare = 0;
  let otherSquare = 0;
  oneRanks.forEach((rankValue, index) => {
    const oneDelta = rankValue - mean;
    const otherDelta = otherRanks[index]! - mean;
    product += oneDelta * otherDelta;
    oneSquare += oneDelta ** 2;
    otherSquare += otherDelta ** 2;
  });
  return product / Math.sqrt(oneSquare * otherSquare);
}

function printCorrelations(problems: readonly VerifiedProblem[]): void {
  console.log("\n## 順位相関（A5・B2・B4）");
  function correlate(
    group: readonly VerifiedProblem[],
    one: keyof typeof featureReaders,
    other: keyof typeof featureReaders,
  ): string {
    const [oneValues, otherValues] = [one, other].map((label) =>
      group.map(({ analysis }) => featureReaders[label](analysis)),
    );
    return `${one}×${other} ${getRankCorrelation(oneValues!, otherValues!).toFixed(2)}`;
  }
  const cellCounts = problems.map(({ analysis }) =>
    featureReaders.マス(analysis),
  );
  const levels = problems.map(({ difficulty }) => Number(difficulty));
  console.log(
    `規模×レベル ${getRankCorrelation(cellCounts, levels).toFixed(2)}`,
  );
  for (const [key, group] of groupBy(
    problems,
    ({ difficulty }) => `L${difficulty}`,
  )) {
    console.log(
      `${key}: ${[
        correlate(group, "先読み", "四角"),
        correlate(group, "重ねる読み", "四角"),
        correlate(group, "先読み", "マス"),
        correlate(group, "先読み", "置き方の平均"),
        correlate(group, "先読み", "重ねる読み"),
      ].join("、")}`,
    );
  }
}

function verifyProblem(
  difficulty: ShikakuDifficulty,
  entry: ShikakuProblemPoolEntry,
  failures: string[],
): VerifiedProblem | null {
  const [candidateNumber, , encodedBoard] = entry;
  const label = `L${difficulty} ${candidateNumber}`;
  const { identity, problem, workload } = toShikakuPooledProblem(entry);
  const candidateIndex =
    candidateNumber - Number(difficulty) * candidatesPerLevel;
  if (
    JSON.stringify(createIdentity(difficulty, candidateIndex)) !==
    JSON.stringify(identity)
  ) {
    failures.push(`${label}: 候補番号と生成条件が合わない`);
  }
  const regenerated = generateShikakuProblem(identity);
  if (
    regenerated.status !== "generated" ||
    encodeShikakuPoolBoard(regenerated.problem.board) !== encodedBoard
  ) {
    failures.push(`${label}: identity から同じ盤面が作れない`);
  }

  const analysis = analyzeShikakuDifficulty(problem);
  if (describeOutcome(analysis) !== `level-${difficulty}`) {
    failures.push(`${label}: 分析し直すと ${describeOutcome(analysis)}`);
  }
  if (analysis.status !== "analyzed") {
    return null;
  }
  const measured = createShikakuSolveWorkload(analysis);
  if (JSON.stringify(measured) !== JSON.stringify(workload)) {
    failures.push(`${label}: 作業の量が分析し直した値と合わない`);
  }
  if (isEasyToGuess(difficulty, identity, problem)) {
    failures.push(`${label}: 試し置きの戻しが少ない`);
  }
  if (!isShikakuSolved(problem.board, analysis.solution)) {
    failures.push(`${label}: 答えがプレイ側の判定を通らない`);
  }
  const { rows, columns } = problem.board;
  return { difficulty, entry, boardSize: { rows, columns }, analysis };
}

function verifyArrangement(
  problems: readonly VerifiedProblem[],
  failures: string[],
): void {
  for (const [key, group] of groupBy(
    problems,
    ({ difficulty }) => `L${difficulty}`,
  )) {
    const { boardSizes } = shikakuLevelCombinations[group[0]!.difficulty];
    const isAlternating = group.every(({ boardSize }, position) => {
      const expected = boardSizes[position % boardSizes.length]!;
      return (
        expected.rows === boardSize.rows &&
        expected.columns === boardSize.columns
      );
    });
    const isInOrder = group.every(({ entry }, position) => {
      const previous = group[position - boardSizes.length];
      return !previous || previous.entry[0] < entry[0];
    });
    if (!isAlternating || !isInOrder) {
      failures.push(`${key}: 盤の大きさが1問おきの、候補番号の順でない`);
    }
  }
}

function verifyNearSolutions(
  problems: readonly VerifiedProblem[],
  failures: string[],
): void {
  console.log(
    `\n## 答えの四角の一致（E3。同じ大きさの全問の組、向きをそろえた最大）`,
  );
  for (const [key, group] of groupBy(
    problems,
    ({ boardSize }) => `${boardSize.columns}×${boardSize.rows}`,
  )) {
    const symmetricKeys = group.map(({ boardSize, analysis }) =>
      listSymmetricRectangleKeys(boardSize, analysis.solution),
    );
    let highest = 0;
    let nearCount = 0;
    symmetricKeys.forEach((keys, index) => {
      const own = new Set(keys[0]);
      for (const others of symmetricKeys.slice(0, index)) {
        const similarity = getSolutionSimilarity(own, others);
        highest = Math.max(highest, similarity);
        nearCount += similarity >= nearSolutionRatio ? 1 : 0;
      }
    });
    console.log(
      `${key}: ${group.length}問、最大 ${highest.toFixed(2)}、${nearSolutionRatio} 以上の組 ${nearCount}`,
    );
    if (nearCount > 0) {
      failures.push(`${key}: 答えの近い組が ${nearCount} ある`);
    }
  }
}

function measureGuessUndoAverage({ entry }: VerifiedProblem): number {
  return measureShikakuGuessUndoAverage(
    decodeShikakuPoolProblem(entry[2]),
    toShikakuPoolIdentity(entry).seed,
  );
}

/** 読みの種類・消えた置き方の数・残る数字の数を、読んだ順に並べた、解く手順の指紋。 */
function getSolvingFingerprint({ entry }: VerifiedProblem): string {
  const { board } = decodeShikakuPoolProblem(entry[2]);
  return traceShikakuHumanSolve(createShikakuReadingBoard(board))
    .steps.map(
      ({ reading, removedPlacementCount, openClueCount }) =>
        `${reading}:${removedPlacementCount}:${openClueCount}`,
    )
    .join(" ");
}

function printSolvingFingerprints(problems: readonly VerifiedProblem[]): void {
  console.log(
    "\n## 解く手順の指紋（E3。読みの種類・消えた置き方の数・残る数字の数の並び）",
  );
  for (const [key, group] of groupBy(
    problems,
    ({ difficulty }) => `L${difficulty}`,
  )) {
    const shared = [...groupBy(group, getSolvingFingerprint).values()].filter(
      ({ length }) => length > 1,
    );
    console.log(
      `${key}: 同じ手順の組 ${shared.length}、そこに入る問題 ${shared.reduce((sum, { length }) => sum + length, 0)}/${group.length}`,
    );
  }
}

function printGuessUndoAverages(problems: readonly VerifiedProblem[]): void {
  console.log(
    "\n## 止まった所だけ当てずっぽうする人の、1問あたりの平均戻し（D1。採るときと同じ試行）",
  );
  for (const [key, group] of groupBy(
    problems,
    ({ difficulty }) => `L${difficulty}`,
  )) {
    console.log(
      `${key}: ${describeDistribution(group.map(measureGuessUndoAverage))}`,
    );
  }
}

function printNaivePlays(
  problems: readonly VerifiedProblem[],
  problemsPerLevel: number,
): void {
  const tries = 3;
  const budgetFactor = 5;
  console.log(
    `\n## 素朴な解き方（D1。各レベルの先頭から ${problemsPerLevel} 問 × ${tries} 回、置く回数の上限は四角の数 × ${budgetFactor}）`,
  );
  console.log(
    "| 解き方 | L | 解けた割合 | 戻さず解けた割合 | 戻した回数 | 置いた回数 ÷ 四角（解けた回） |",
  );
  console.log("|---|---|---|---|---|---|");
  for (const strategy of shikakuNaiveStrategies) {
    for (const [key, group] of groupBy(
      problems,
      ({ difficulty }) => difficulty,
    )) {
      const results = group.slice(0, problemsPerLevel).flatMap(({ entry }) => {
        const board = createShikakuReadingBoard(
          decodeShikakuPoolProblem(entry[2]).board,
        );
        const clueCount = board.initialState.length;
        return Array.from({ length: tries }, (_, attempt) => ({
          clueCount,
          ...playShikakuNaively(
            board,
            strategy,
            createProblemSeededRandom(
              `shikaku-naive:${entry[0]}:${strategy}:${attempt}`,
            ),
            clueCount * budgetFactor,
          ),
        }));
      });
      const solved = results.filter((result) => result.solved);
      const withoutUndo = solved.filter(({ undoCount }) => undoCount === 0);
      console.log(
        `| ${strategy} | ${key} | ${(solved.length / results.length).toFixed(2)} | ${(withoutUndo.length / results.length).toFixed(2)} | ${describeDistribution(results.map(({ undoCount }) => undoCount))} | ${describeDistribution(solved.map(({ placementCount, clueCount }) => placementCount / clueCount))} |`,
      );
    }
  }
}

function verifyPool(): void {
  const startedAt = performance.now();
  const failures: string[] = [];
  const problems = difficultyLevels.flatMap(({ id }) =>
    listShikakuPoolEntries(id).flatMap(
      (entry) => verifyProblem(id, entry, failures) ?? [],
    ),
  );
  const verifiedMilliseconds = performance.now() - startedAt;

  printFeatureTable(
    "採った問題の特徴（10/50/90 と最小〜最大。B1・B3・C1・C3）",
    problems,
    ({ difficulty }) => `L${difficulty}`,
  );
  printFeatureTable(
    "盤の大きさごと（B2・C2）",
    problems,
    ({ difficulty, boardSize }) =>
      `L${difficulty} ${boardSize.columns}×${boardSize.rows}`,
  );
  printCorrelations(problems);
  console.log("\n## 要る読みと生成条件（B5・E2）");
  for (const [key, group] of groupBy(
    problems,
    ({ difficulty }) => `L${difficulty}`,
  )) {
    console.log(
      `${key}: ${countBy(group, ({ analysis }) => analysis.reading.requiredReading)} / 数の選び方 ${countBy(group, ({ entry }) => toShikakuPoolIdentity(entry).conditions.areaProfile)}`,
    );
  }
  verifyArrangement(problems, failures);
  verifyNearSolutions(problems, failures);
  printSolvingFingerprints(problems);
  printGuessUndoAverages(problems);

  const json = readFileSync(outputPath);
  console.log(
    `\n問題集: ${problems.length}問、${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト`,
  );
  const selectionTimes = difficultyLevels.flatMap(({ id }) =>
    Array.from({ length: 200 }, (_, attempt) => {
      const selectedAt = performance.now();
      selectShikakuProblemForDifficulty(id, `verify-${attempt}`);
      return performance.now() - selectedAt;
    }),
  );
  console.log(`選んで復元する時間: ${describeDistribution(selectionTimes)} ms`);
  console.log(
    `作り直しと分析し直し ${(verifiedMilliseconds / 1000).toFixed(1)} 秒`,
  );

  const naiveCount = readOption("naive");
  if (naiveCount !== undefined) {
    printNaivePlays(problems, Number(naiveCount));
  }

  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log("--verify: 不一致 0 件");
}

const sampleFeatureLabels = [
  "四角",
  "先読み",
  "重ねる読み",
  "置き方の平均",
  "入口",
  "幅1の帯",
] as const satisfies readonly (keyof typeof featureReaders)[];

/** 特徴と平均戻しが組の中央値に最も近い問題。 */
function findTypicalProblem(
  problems: readonly VerifiedProblem[],
): VerifiedProblem {
  const measurements = problems.map((problem) => ({
    problem,
    values: [
      ...sampleFeatureLabels.map((label) =>
        featureReaders[label](problem.analysis),
      ),
      measureGuessUndoAverage(problem),
    ],
  }));
  const scales = (measurements[0]?.values ?? []).map((_, axis) => {
    const values = measurements
      .map((measurement) => measurement.values[axis]!)
      .sort((left, right) => left - right);
    const spread = quantile(values, 0.9) - quantile(values, 0.1);
    return { median: quantile(values, 0.5), spread: spread || 1 };
  });
  function getDistance(values: readonly number[]): number {
    return scales.reduce(
      (sum, { median, spread }, axis) =>
        sum + Math.abs(values[axis]! - median) / spread,
      0,
    );
  }
  return measurements.reduce((nearest, measurement) =>
    getDistance(measurement.values) < getDistance(nearest.values)
      ? measurement
      : nearest,
  ).problem;
}

/** 要る読みの重さの順（2手先以上、先読み、重ねる読み、入口の狭さ）。 */
function compareReadingWeight(
  { analysis: one }: VerifiedProblem,
  { analysis: other }: VerifiedProblem,
): number {
  return (
    one.reading.deepLookaheadCount - other.reading.deepLookaheadCount ||
    one.reading.oneAheadCount - other.reading.oneAheadCount ||
    one.reading.heldReadingCount - other.reading.heldReadingCount ||
    other.scale.entryRatio - one.scale.entryRatio
  );
}

function printSample(label: string, verified: VerifiedProblem): void {
  const { difficulty, entry, boardSize, analysis } = verified;
  const { problem, identity } = toShikakuPooledProblem(entry);
  console.log(
    `\n### ${label}: L${difficulty} ${createProblemId(identity)}（候補 ${entry[0]}、${boardSize.columns}×${boardSize.rows}） ${sampleFeatureLabels
      .map((name) => `${name} ${formatNumber(featureReaders[name](analysis))}`)
      .join(
        "、",
      )}、2手先以上 ${analysis.reading.deepLookaheadCount}、平均戻し ${formatNumber(measureGuessUndoAverage(verified))}`,
  );
  console.log(`/puzzles/shikaku/play/${createProblemId(identity)}`);
  for (let row = 0; row < boardSize.rows; row += 1) {
    const columns = Array.from({ length: boardSize.columns }, (_, column) => ({
      clue: problem.board.clues[row * boardSize.columns + column] ?? ".",
      owner: analysis.solution.findIndex(
        ({ top, left, height, width }) =>
          row >= top &&
          row < top + height &&
          column >= left &&
          column < left + width,
      ),
    }));
    console.log(
      `${columns.map(({ clue }) => String(clue).padStart(3)).join("")}    ${columns.map(({ owner }) => String.fromCharCode(65 + owner)).join(" ")}`,
    );
  }
}

function printSamples(): void {
  const failures: string[] = [];
  const problems = difficultyLevels.flatMap(({ id }) =>
    listShikakuPoolEntries(id).flatMap(
      (entry) => verifyProblem(id, entry, failures) ?? [],
    ),
  );
  const byStream = groupBy(
    problems,
    ({ difficulty, boardSize }) =>
      `L${difficulty} ${boardSize.columns}×${boardSize.rows}`,
  );
  for (const [key, group] of groupBy(
    problems,
    ({ difficulty }) => `L${difficulty}`,
  )) {
    const byWeight = group.toSorted(compareReadingWeight);
    printSample(`${key} 代表`, findTypicalProblem(group));
    printSample(`${key} 最弱`, byWeight[0]!);
    printSample(`${key} 最重`, byWeight.at(-1)!);
  }
  for (const [key, group] of byStream) {
    printSample(`${key} の中央`, findTypicalProblem(group));
  }
}

if (Bun.argv.includes("--help")) {
  console.log(usage);
} else if (Bun.argv.includes("--worker")) {
  runWorker(Bun.argv.slice(Bun.argv.indexOf("--worker") + 1));
} else if (Bun.argv.includes("--verify")) {
  verifyPool();
} else if (Bun.argv.includes("--samples")) {
  printSamples();
} else {
  await generatePool();
}
