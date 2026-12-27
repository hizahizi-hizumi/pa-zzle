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
  assessLoopPuzzleDifficulty,
  type LoopPuzzleDifficulty,
  listLoopPuzzleGenerationConditions,
} from "@/games/loop-puzzle/difficulty";
import {
  analyzeLoopPuzzleBoard,
  countLoopPuzzleStalls,
  createLoopPuzzleSolveWorkload,
  type LoopPuzzleDifficultyAnalysis,
} from "@/games/loop-puzzle/problem/difficulty-analysis";
import { LINE } from "@/games/loop-puzzle/problem/generation/basic-reading";
import {
  expertReadings,
  LOOP_PUZZLE_MAXIMUM_LOOKAHEAD_DEPTH,
  patternReadings,
  smallLoopReadings,
  solveUniqueLoopPuzzle,
} from "@/games/loop-puzzle/problem/generation/human-solver";
import { countLoopPuzzleLoops } from "@/games/loop-puzzle/problem/generation/loop-counter";
import {
  playLoopPuzzleByDrawing,
  playLoopPuzzleByGuessing,
} from "@/games/loop-puzzle/problem/generation/naive-solver";
import {
  areLoopPuzzleLoopsSimilar,
  countLoopPuzzleLoopDifference,
  findLoopPuzzleAdmissionRejection,
  loopPuzzleAdmissionLimits,
  measureLoopPuzzleMargin,
  measureLoopPuzzleZeroGroup,
  readLoopPuzzleEnclosedCells,
} from "@/games/loop-puzzle/problem/generation/pool-admission";
import { createLoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";
import { generateLoopPuzzleProblem } from "@/games/loop-puzzle/problem/generator";
import {
  LOOP_PUZZLE_GENERATOR_VERSION,
  type LoopPuzzleProblemIdentity,
} from "@/games/loop-puzzle/problem/problem";
import {
  type LoopPuzzleProblemPool,
  type LoopPuzzleProblemPoolEntry,
  listLoopPuzzlePoolEntries,
  toLoopPuzzlePoolEntry,
  toLoopPuzzlePooledProblem,
  toLoopPuzzlePoolIdentity,
} from "@/games/loop-puzzle/problem/problem-pool";
import { selectLoopPuzzleProblemForDifficulty } from "@/games/loop-puzzle/problem-selection";
import {
  formatLoopPuzzleBoard,
  type LoopPuzzleBoard,
  parseLoopPuzzleBoard,
} from "@/games/loop-puzzle/puzzle/board";
import { isLoopPuzzleSolved } from "@/games/loop-puzzle/puzzle/rules";
import { createProblemSeededRandom } from "@/games/problem-seed";

const defaultPerLevel = 500;
const candidatesPerLevel = 1_000_000;
/** 時間で切ると機械によって問題集が変わるので、打ち切りは候補の数で置く。 */
const maximumCandidateCount = 40_000;

const usage = `Usage: bun run --cwd problem-pools generate loop-puzzle [options]

レベルごとに、生成条件（listLoopPuzzleGenerationConditions）を候補番号の順に巡回して候補を作り、分析・分類する。
レベル 1 から順に、候補番号の順で、そのレベルに分類された候補を採る。ただし、輪が盤の端から離れた盤面、0 が大きく固まった盤面、
同じ広さの採った問題と輪がほとんど同じ盤面（loopPuzzleAdmissionLimits）は除く。

Options:
  --per-level <n>    レベルごとの問題数 (default: ${defaultPerLevel})
  --jobs <n>         並列ワーカー数 (default: 3)
  --block <n>        1つのワーカーに渡す候補数 (default: 100)
  --cache-dir <d>    調べた候補をレベルごとに <d> へ追記し、あれば読んで続きから作る。生成・分析のコードを変えたら消す
  --deadline <s>     この秒数を過ぎたら新しい候補を流さず、調べた分を残して終える（終わっていなければ終了コード 3）
  --verify           生成せず、同梱の問題集の全問を identity から作り直し、分析・分類し直し、読みを使わずに答えの数を数え、
                     採るときの決まりを全問の組から数え直す。分布・生成条件の内訳・JSON の大きさ・選択時間も出す
  --naive <n>        --verify と一緒に使う。各レベル n 問に素朴な解き方を3回ずつ当てる（検査 D1）`;

const outputPath = new URL(
  "../../frontend/src/games/loop-puzzle/problem/problem-pool.json",
  import.meta.url,
);

type AnalyzedDifficulty = Extract<
  LoopPuzzleDifficultyAnalysis,
  { status: "analyzed" }
>;

/** 調べた候補。`outcome` は `rejected`・`invalid`・`unsupported`・`requires-trial`・`unlisted-combination`・`level-<n>`。 */
type Candidate = {
  index: number;
  milliseconds: number;
  outcome: string;
  entry?: LoopPuzzleProblemPoolEntry;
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

function createIdentity(
  difficulty: LoopPuzzleDifficulty,
  index: number,
): LoopPuzzleProblemIdentity {
  const conditions = listLoopPuzzleGenerationConditions(difficulty);
  return {
    generatorVersion: LOOP_PUZZLE_GENERATOR_VERSION,
    seed: String(Number(difficulty) * candidatesPerLevel + index),
    conditions: conditions[index % conditions.length]!,
  };
}

function describeOutcome(analysis: LoopPuzzleDifficultyAnalysis): string {
  const assessment = assessLoopPuzzleDifficulty(analysis);
  switch (assessment.status) {
    case "classified":
      return `level-${assessment.difficulty}`;
    case "out-of-range":
      return assessment.reason;
    default:
      return assessment.status;
  }
}

function evaluateCandidate(
  difficulty: LoopPuzzleDifficulty,
  index: number,
): Candidate {
  const startedAt = performance.now();
  const result = generateLoopPuzzleProblem(createIdentity(difficulty, index));
  const outcome =
    result.status === "rejected"
      ? "rejected"
      : describeOutcome(result.difficultyAnalysis);
  const candidate = {
    index,
    milliseconds: performance.now() - startedAt,
    outcome,
  };
  return result.status === "generated" &&
    result.difficultyAnalysis.status === "analyzed" &&
    outcome === `level-${difficulty}`
    ? {
        ...candidate,
        entry: toLoopPuzzlePoolEntry(
          result.identity,
          result.problem.board,
          createLoopPuzzleSolveWorkload(result.difficultyAnalysis),
        ),
      }
    : candidate;
}

function runWorker(args: readonly string[]): void {
  const [difficulty, start, count] = args;
  const end = Number(start) + Number(count);
  for (let index = Number(start); index < end; index += 1) {
    console.log(
      JSON.stringify(
        evaluateCandidate(difficulty as LoopPuzzleDifficulty, index),
      ),
    );
  }
}

type Batch = { difficulty: LoopPuzzleDifficulty; start: number; count: number };

async function runBatch({
  difficulty,
  start,
  count,
}: Batch): Promise<Candidate[]> {
  const worker = Bun.spawn(
    [
      process.execPath,
      Bun.fileURLToPath(import.meta.url),
      "--worker",
      difficulty,
      String(start),
      String(count),
    ],
    { stdout: "pipe", stderr: "inherit" },
  );
  const output = await new Response(worker.stdout).text();
  if ((await worker.exited) !== 0) {
    throw new Error(`Worker failed for level ${difficulty} from ${start}`);
  }
  return output
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as Candidate);
}

/** 読むモデルの答えの線から、輪が囲むマスを求める。 */
function readEnclosedCells(board: LoopPuzzleBoard): boolean[] {
  const solution = solveUniqueLoopPuzzle(createLoopPuzzleReadingBoard(board), {
    readings: expertReadings,
    lookaheadDepth: LOOP_PUZZLE_MAXIMUM_LOOKAHEAD_DEPTH,
  });
  if (solution === null) {
    throw new Error(`${formatLoopPuzzleBoard(board).join("/")}: 解けない`);
  }
  return readLoopPuzzleEnclosedCells(board, solution);
}

type LevelSelection = {
  chosen: LoopPuzzleProblemPoolEntry[];
  scannedCount: number;
  rejections: string[];
};

/** 候補を番号の順に見て採る。採った問題は、レベルをまたいで同じ広さの問題と比べる。 */
class PoolSelector {
  readonly #admittedLoopsBySize = new Map<string, boolean[][]>();
  readonly #enclosedBySeed = new Map<number, boolean[]>();
  readonly #perLevel: number;

  constructor(perLevel: number) {
    this.#perLevel = perLevel;
  }

  select(
    candidatesByLevel: ReadonlyMap<LoopPuzzleDifficulty, readonly Candidate[]>,
  ): Map<LoopPuzzleDifficulty, LevelSelection> {
    this.#admittedLoopsBySize.clear();
    return new Map(
      difficultyLevels.map(({ id }) => [
        id,
        this.#selectLevel(candidatesByLevel.get(id) ?? []),
      ]),
    );
  }

  #selectLevel(candidates: readonly Candidate[]): LevelSelection {
    const chosen: LoopPuzzleProblemPoolEntry[] = [];
    const rejections: string[] = [];
    let scannedCount = 0;
    for (const { entry } of candidates) {
      if (chosen.length >= this.#perLevel) {
        break;
      }
      scannedCount += 1;
      if (!entry) {
        continue;
      }
      const { board } = toLoopPuzzlePooledProblem(entry).problem;
      const size = describeSize(board);
      const enclosed =
        this.#enclosedBySeed.get(entry[0]) ?? readEnclosedCells(board);
      this.#enclosedBySeed.set(entry[0], enclosed);
      const admittedLoops = this.#admittedLoopsBySize.get(size) ?? [];
      const rejection = findLoopPuzzleAdmissionRejection(
        board,
        enclosed,
        admittedLoops,
      );
      if (rejection) {
        rejections.push(rejection);
        continue;
      }
      this.#admittedLoopsBySize.set(size, [...admittedLoops, enclosed]);
      chosen.push(entry);
    }
    return { chosen, scannedCount, rejections };
  }
}

function readCache(
  cacheDirectory: string | undefined,
  difficulty: LoopPuzzleDifficulty,
): Candidate[] {
  const path = `${cacheDirectory}/level-${difficulty}.jsonl`;
  if (cacheDirectory === undefined || !existsSync(path)) {
    return [];
  }
  return readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line) as Candidate);
}

/** 並列で調べた順に追記するので、候補番号が 0 から途切れずに続く所までを、番号の順に使う。 */
function takeContiguous(candidates: readonly Candidate[]): Candidate[] {
  const candidatesByIndex = new Map(
    candidates.map((candidate) => [candidate.index, candidate]),
  );
  const contiguous: Candidate[] = [];
  for (
    let candidate = candidatesByIndex.get(0);
    candidate;
    candidate = candidatesByIndex.get(contiguous.length)
  ) {
    contiguous.push(candidate);
  }
  return contiguous;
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
  const sorted = values.toSorted((left, right) => left - right);
  return `${[0.1, 0.5, 0.9].map((ratio) => formatNumber(quantile(sorted, ratio))).join("/")} (${formatNumber(sorted[0] ?? Number.NaN)}〜${formatNumber(sorted.at(-1) ?? Number.NaN)})`;
}

function countBy<T>(
  values: readonly T[],
  keyOf: (value: T) => string | number,
): string {
  const counts = new Map<string, number>();
  for (const value of values) {
    const key = String(keyOf(value));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts]
    .sort(([left], [right]) =>
      left.localeCompare(right, undefined, { numeric: true }),
    )
    .map(([key, count]) => `${key} ${count}`)
    .join("、");
}

function describeSize({
  columns,
  rows,
}: {
  columns: number;
  rows: number;
}): string {
  return `${columns}×${rows}`;
}

function printGenerationReport(
  candidatesByLevel: ReadonlyMap<LoopPuzzleDifficulty, readonly Candidate[]>,
  selections: ReadonlyMap<LoopPuzzleDifficulty, LevelSelection>,
): void {
  console.log("\n## 収率（候補番号の順に、採り終えた位置まで。E1）");
  console.log(
    "| L | 採った | 見た候補 | 候補/問 | 内訳 | 採るときの決まりで除いた | CPU 秒（和） | 1候補 平均 / p95 ms |",
  );
  console.log("|---|---|---|---|---|---|---|---|");
  for (const [id, { chosen, scannedCount, rejections }] of selections) {
    const scanned = candidatesByLevel.get(id)!.slice(0, scannedCount);
    const milliseconds = scanned
      .map((candidate) => candidate.milliseconds)
      .sort((left, right) => left - right);
    const total = milliseconds.reduce((sum, value) => sum + value, 0);
    console.log(
      `| ${id} | ${chosen.length} | ${scannedCount} | ${formatNumber(scannedCount / chosen.length)} | ${countBy(scanned, ({ outcome }) => outcome)} | ${countBy(rejections, (rejection) => rejection)} | ${(total / 1000).toFixed(0)} | ${(total / scannedCount).toFixed(0)} / ${quantile(milliseconds, 0.95).toFixed(0)} |`,
    );
  }
  console.log("\n## 広さごとの収率（採るときの決まりをかける前）");
  for (const [id, { scannedCount }] of selections) {
    const conditions = listLoopPuzzleGenerationConditions(id);
    const scanned = candidatesByLevel.get(id)!.slice(0, scannedCount);
    const candidatesBySize = Map.groupBy(scanned, ({ index }) =>
      describeSize(conditions[index % conditions.length]!),
    );
    for (const [size, candidates] of candidatesBySize) {
      const hitCount = candidates.filter(({ entry }) => entry).length;
      console.log(
        `L${id} ${size}: 候補 ${candidates.length}、当たり ${hitCount}、候補/問 ${formatNumber(candidates.length / hitCount)}`,
      );
    }
  }
}

/** 1問を1行にして、差分を読みやすくする。 */
function formatPoolJson({
  generatorVersion,
  levels,
}: LoopPuzzleProblemPool): string {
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

async function generatePool(): Promise<void> {
  const perLevel = readPositiveInteger("per-level", defaultPerLevel);
  const jobs = readPositiveInteger("jobs", 3);
  const block = readPositiveInteger("block", 100);
  const startedAt = performance.now();
  const deadline =
    startedAt +
    Number(readOption("deadline") ?? Number.POSITIVE_INFINITY) * 1000;
  const cacheDirectory = readOption("cache-dir");
  if (cacheDirectory !== undefined) {
    mkdirSync(cacheDirectory, { recursive: true });
  }
  const candidatesByLevel = new Map<LoopPuzzleDifficulty, Candidate[]>(
    difficultyLevels.map(({ id }) => [
      id,
      takeContiguous(readCache(cacheDirectory, id)),
    ]),
  );
  const selector = new PoolSelector(perLevel);

  function listBatches(
    selections: ReadonlyMap<LoopPuzzleDifficulty, LevelSelection>,
  ): Batch[] {
    return difficultyLevels.flatMap(function listLevelBatches({ id }) {
      const { chosen } = selections.get(id)!;
      const candidates = candidatesByLevel.get(id)!;
      if (chosen.length >= perLevel) {
        return [];
      }
      if (candidates.length >= maximumCandidateCount) {
        throw new Error(
          `レベル ${id}: ${maximumCandidateCount} 候補で ${chosen.length} 問`,
        );
      }
      const rate = Math.max(chosen.length, 1) / Math.max(candidates.length, 1);
      const expectedCount = ((perLevel - chosen.length) / rate) * 1.05;
      const batchCount = Math.min(Math.ceil(expectedCount / block), jobs * 4);
      return Array.from({ length: batchCount }, (_, batch) => ({
        difficulty: id,
        start: candidates.length + batch * block,
        count: block,
      }));
    });
  }

  let selections = selector.select(candidatesByLevel);
  for (
    let batches = listBatches(selections);
    batches.length > 0;
    batches = listBatches(selections)
  ) {
    if (performance.now() > deadline) {
      console.log("期限を過ぎたので止める");
      process.exit(3);
    }
    await Promise.all(
      Array.from({ length: jobs }, async function runBatches() {
        for (
          let batch = batches.shift();
          batch && performance.now() <= deadline;
          batch = batches.shift()
        ) {
          const candidates = await runBatch(batch);
          candidatesByLevel.get(batch.difficulty)!.push(...candidates);
          if (cacheDirectory !== undefined) {
            appendFileSync(
              `${cacheDirectory}/level-${batch.difficulty}.jsonl`,
              `${candidates.map((candidate) => JSON.stringify(candidate)).join("\n")}\n`,
            );
          }
        }
      }),
    );
    for (const { id } of difficultyLevels) {
      candidatesByLevel.set(id, takeContiguous(candidatesByLevel.get(id)!));
    }
    selections = selector.select(candidatesByLevel);
    console.log(
      `${((performance.now() - startedAt) / 1000).toFixed(0)}秒: ${difficultyLevels
        .map(
          ({ id }) =>
            `L${id} ${selections.get(id)!.chosen.length}/${candidatesByLevel.get(id)!.length}`,
        )
        .join("、")}`,
    );
  }

  writeFileSync(
    outputPath,
    formatPoolJson({
      generatorVersion: LOOP_PUZZLE_GENERATOR_VERSION,
      levels: Object.fromEntries(
        difficultyLevels.map(({ id }) => [id, selections.get(id)!.chosen]),
      ) as unknown as LoopPuzzleProblemPool["levels"],
    }),
  );
  printGenerationReport(candidatesByLevel, selections);
}

type VerifiedProblem = {
  difficulty: LoopPuzzleDifficulty;
  entry: LoopPuzzleProblemPoolEntry;
  board: LoopPuzzleBoard;
  enclosed: boolean[];
  analysis: AnalyzedDifficulty;
};

function countDeepLookaheads({ reading }: AnalyzedDifficulty): number {
  return reading.stalls.filter(
    ({ kind, depth }) => kind === "lookahead" && depth >= 3,
  ).length;
}

/** 1回の手詰まりで効く所が、未定の辺に占める割合の最小。小さいほど、効く1か所を探すのが重い。 */
function measureNarrowestStall({ reading }: AnalyzedDifficulty): number {
  return Math.min(
    1,
    ...reading.stalls.map(
      ({ kind, refutationCount, decidedCount, undecidedCount }) =>
        (kind === "lookahead" ? refutationCount / 2 : decidedCount) /
        undecidedCount,
    ),
  );
}

const featureReaders = {
  マス: ({ scale }) => scale.columns * scale.rows,
  線の長さ: ({ scale }) => scale.lineCount,
  数字の割合: ({ scale }) => scale.clueShare,
  入口: ({ reading }) => reading.entryRatio,
  手詰まり: ({ reading }) => reading.stalls.length,
  角の定石: ({ reading }) => countLoopPuzzleStalls(reading.stalls, "corner"),
  輪: ({ reading }) => countLoopPuzzleStalls(reading.stalls, "loop"),
  先読み: ({ reading }) => countLoopPuzzleStalls(reading.stalls, "lookahead"),
  深さを混ぜた先読み: ({ reading }) => reading.combinedLookaheadCount,
  "3手先以上": countDeepLookaheads,
  要る深さ: ({ reading }) => reading.lookaheadDepths.pattern,
  内外を知る人の深さ: ({ reading }) => reading.lookaheadDepths.expert,
  定石を知らない人の深さ: ({ reading }) => reading.lookaheadDepths.novice,
  見つけにくさ: measureNarrowestStall,
  基本の読みの回数: ({ reading }) => reading.basicRoundCount,
  点の読みが要る線: ({ scale, reading }) =>
    reading.remainingLines.clue / scale.lineCount,
} as const satisfies Record<string, (analysis: AnalyzedDifficulty) => number>;

function printFeatureTable(
  problemsByLabel: ReadonlyMap<string, readonly VerifiedProblem[]>,
): void {
  const labels = Object.keys(featureReaders);
  console.log(`| L | 件数 | ${labels.join(" | ")} |`);
  console.log(`|---|---|${labels.map(() => "---").join("|")}|`);
  for (const [label, problems] of problemsByLabel) {
    const cells = Object.values(featureReaders).map((readFeature) =>
      describeDistribution(
        problems.map(({ analysis }) => readFeature(analysis)),
      ),
    );
    console.log(`| ${label} | ${problems.length} | ${cells.join(" | ")} |`);
  }
}

function rankValues(values: readonly number[]): number[] {
  const sorted = values.toSorted((left, right) => left - right);
  return values.map(
    (value) => (sorted.indexOf(value) + sorted.lastIndexOf(value)) / 2,
  );
}

/** 順位相関。同じ値には平均の順位を付ける。 */
function correlateRanks(
  left: readonly number[],
  right: readonly number[],
): number {
  const [leftRanks, rightRanks] = [rankValues(left), rankValues(right)];
  const middle = (left.length - 1) / 2;
  function sumProducts(first: readonly number[], second: readonly number[]) {
    return first.reduce(
      (sum, rank, index) => sum + (rank - middle) * (second[index]! - middle),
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

type FeatureLabel = keyof typeof featureReaders;

function describeCorrelations(
  problems: readonly VerifiedProblem[],
  base: FeatureLabel,
  others: readonly FeatureLabel[],
): string {
  function readAll(label: FeatureLabel): number[] {
    return problems.map(({ analysis }) => featureReaders[label](analysis));
  }
  return others
    .map(
      (label) =>
        `${label} ${correlateRanks(readAll(base), readAll(label)).toFixed(2)}`,
    )
    .join("、");
}

function printReadingKinds(problems: readonly VerifiedProblem[]): string {
  function shareOf(matches: (analysis: AnalyzedDifficulty) => boolean): string {
    return (
      problems.filter(({ analysis }) => matches(analysis)).length /
      problems.length
    ).toFixed(2);
  }
  const depths = [1, 2, 3, 4].map(
    (depth) =>
      `${depth}手先 ${shareOf(({ reading }) =>
        reading.stalls.some(
          (stall) => stall.kind === "lookahead" && stall.depth === depth,
        ),
      )}`,
  );
  return [
    `角の定石 ${shareOf(({ reading }) => countLoopPuzzleStalls(reading.stalls, "corner") > 0)}`,
    `輪 ${shareOf(({ reading }) => countLoopPuzzleStalls(reading.stalls, "loop") > 0)}`,
    ...depths,
    `内外で先読みが浅くなる ${shareOf(({ reading }) => reading.lookaheadDepths.expert < reading.lookaheadDepths.pattern)}`,
  ].join("、");
}

const boardTransforms = {
  転置: (rows: readonly string[]) =>
    Array.from(rows[0] ?? "", (_, column) =>
      rows.map((row) => row[column]).join(""),
    ),
  "180度回転": (rows: readonly string[]) =>
    rows.toReversed().map((row) => Array.from(row).reverse().join("")),
  左右反転: (rows: readonly string[]) =>
    rows.map((row) => Array.from(row).reverse().join("")),
} as const;

/** 転置した盤面は、分類の前に広さを元へ戻す。 */
function assessTransformed(
  board: LoopPuzzleBoard,
  transform: (rows: readonly string[]) => readonly string[],
): string {
  const analysis = analyzeLoopPuzzleBoard(
    parseLoopPuzzleBoard(transform(formatLoopPuzzleBoard(board))),
  );
  return describeOutcome(
    analysis.status === "analyzed"
      ? {
          ...analysis,
          scale: {
            ...analysis.scale,
            columns: board.columns,
            rows: board.rows,
          },
        }
      : analysis,
  );
}

/** 問題集の全問の組から、輪がほとんど同じ問題と、最も近い輪の違いを数え直す。 */
function inspectLoopDifferences(
  problems: readonly VerifiedProblem[],
): string[] {
  const failures: string[] = [];
  const problemsBySize = Map.groupBy(problems, ({ board }) =>
    describeSize(board),
  );
  for (const [size, group] of problemsBySize) {
    let closest = Number.POSITIVE_INFINITY;
    let similarCount = 0;
    group.forEach((problem, index) => {
      for (const other of group.slice(index + 1)) {
        const difference =
          countLoopPuzzleLoopDifference(
            problem.board,
            problem.enclosed,
            other.enclosed,
          ) / problem.enclosed.length;
        closest = Math.min(closest, difference);
        similarCount += areLoopPuzzleLoopsSimilar(
          problem.board,
          problem.enclosed,
          other.enclosed,
        )
          ? 1
          : 0;
      }
    });
    console.log(
      `${size}: ${group.length}問、囲むマスの違いの最小 ${closest.toFixed(3)}、近すぎる組 ${similarCount}`,
    );
    if (similarCount > 0) {
      failures.push(`${size}: 輪が近すぎる組 ${similarCount}`);
    }
  }
  return failures;
}

function runNaivePlays(
  problems: readonly VerifiedProblem[],
  problemsPerLevel: number,
): void {
  const tryCount = 3;
  const undoBudget = 60;
  const budgetFactor = 5;
  const plays = {
    読まずに無作為: (board, random, lineCount) =>
      playLoopPuzzleByDrawing(
        board,
        "random",
        random,
        lineCount * budgetFactor,
      ),
    読まずに欲張り: (board, random, lineCount) =>
      playLoopPuzzleByDrawing(
        board,
        "greedy",
        random,
        lineCount * budgetFactor,
      ),
    "数字と点＋当てずっぽう": (board, random) =>
      playLoopPuzzleByGuessing(board, smallLoopReadings, random, undoBudget),
    "定石と輪＋当てずっぽう": (board, random) =>
      playLoopPuzzleByGuessing(board, patternReadings, random, undoBudget),
  } as const satisfies Record<
    string,
    (
      board: ReturnType<typeof createLoopPuzzleReadingBoard>,
      random: ReturnType<typeof createProblemSeededRandom>,
      lineCount: number,
    ) => ReturnType<typeof playLoopPuzzleByDrawing>
  >;
  console.log(
    `\n## 素朴な解き方（D1。各レベルの先頭から ${problemsPerLevel} 問 × ${tryCount} 回。読まない解き方は線の長さの ${budgetFactor} 倍まで、当てずっぽうは戻し ${undoBudget} 回まで）`,
  );
  console.log("| L | 解き方 | 解けた割合 | 戻さずに解けた割合 | 戻した回数 |");
  console.log("|---|---|---|---|---|");
  for (const { id } of difficultyLevels) {
    const group = problems
      .filter(({ difficulty }) => difficulty === id)
      .slice(0, problemsPerLevel);
    for (const [name, play] of Object.entries(plays)) {
      const results = group.flatMap(({ entry, board, analysis }) =>
        Array.from({ length: tryCount }, (_, attempt) =>
          play(
            createLoopPuzzleReadingBoard(board),
            createProblemSeededRandom(
              `loop-puzzle-naive:${entry[0]}:${name}:${attempt}`,
            ),
            analysis.scale.lineCount,
          ),
        ),
      );
      const solved = results.filter((result) => result.solved);
      console.log(
        `| ${id} | ${name} | ${(solved.length / results.length).toFixed(2)} | ${(solved.filter(({ undoCount }) => undoCount === 0).length / results.length).toFixed(2)} | ${describeDistribution(results.map(({ undoCount }) => undoCount))} |`,
      );
    }
  }
}

function verifyEntry(
  difficulty: LoopPuzzleDifficulty,
  entry: LoopPuzzleProblemPoolEntry,
  reportFailure: (message: string) => void,
): VerifiedProblem | null {
  const identity = toLoopPuzzlePoolIdentity(entry);
  const { problem, workload } = toLoopPuzzlePooledProblem(entry);
  const { board } = problem;
  const expected = createIdentity(
    difficulty,
    entry[0] - Number(difficulty) * candidatesPerLevel,
  );
  if (!Bun.deepEquals(expected, identity)) {
    reportFailure("候補番号と生成条件が合わない");
  }
  const regenerated = generateLoopPuzzleProblem(identity);
  if (
    regenerated.status !== "generated" ||
    !Bun.deepEquals(
      formatLoopPuzzleBoard(regenerated.problem.board),
      formatLoopPuzzleBoard(board),
    )
  ) {
    reportFailure("identity から同じ盤面が作れない");
  }
  if (countLoopPuzzleLoops(board) !== 1) {
    reportFailure("読みを使わずに数えた答えが1つでない");
  }

  const analysis = analyzeLoopPuzzleBoard(board);
  const outcome = describeOutcome(analysis);
  if (outcome !== `level-${difficulty}`) {
    reportFailure(`分析し直すと ${outcome}`);
  }
  if (analysis.status !== "analyzed") {
    return null;
  }
  if (!Bun.deepEquals(createLoopPuzzleSolveWorkload(analysis), workload)) {
    reportFailure("作業の量が分析し直した値と合わない");
  }
  const solution = solveUniqueLoopPuzzle(createLoopPuzzleReadingBoard(board), {
    readings: expertReadings,
    lookaheadDepth: LOOP_PUZZLE_MAXIMUM_LOOKAHEAD_DEPTH,
  })!;
  if (
    !isLoopPuzzleSolved(
      board,
      Array.from(solution, (mark) => (mark === LINE ? "line" : null)),
    )
  ) {
    reportFailure("答えがプレイ側の判定を通らない");
  }
  const enclosed = readLoopPuzzleEnclosedCells(board, solution);
  const margin = measureLoopPuzzleMargin(board, enclosed);
  if (margin > loopPuzzleAdmissionLimits.maximumMargin) {
    reportFailure(`盤の端から ${margin} 列空いている`);
  }
  const zeroGroupSize = measureLoopPuzzleZeroGroup(board);
  if (zeroGroupSize > loopPuzzleAdmissionLimits.maximumZeroGroupSize) {
    reportFailure(`0 が ${zeroGroupSize} つ固まっている`);
  }
  return { difficulty, entry, board, enclosed, analysis };
}

function verifyPool(): void {
  const startedAt = performance.now();
  const failures: string[] = [];
  const problems: VerifiedProblem[] = [];
  for (const { id } of difficultyLevels) {
    const entries = listLoopPuzzlePoolEntries(id);
    entries.forEach((entry, position) => {
      const label = `L${id} ${entry[0]}`;
      if (position > 0 && entry[0] <= entries[position - 1]![0]) {
        failures.push(`${label}: 候補番号の順に並んでいない`);
      }
      const problem = verifyEntry(id, entry, (message) =>
        failures.push(`${label}: ${message}`),
      );
      if (problem) {
        problems.push(problem);
      }
    });
    const identities = entries.map(toLoopPuzzlePoolIdentity);
    console.log(
      `L${id}: ${entries.length}問。広さ ${countBy(identities, ({ conditions }) => describeSize(conditions))}。囲む割合 ${countBy(entries, (entry) => entry[1])}。外し方 ${countBy(entries, (entry) => entry[2])}。数字の目安 ${countBy(entries, (entry) => entry[3])}`,
    );
  }
  const problemsByLevel = Map.groupBy(
    problems,
    ({ difficulty }) => `L${difficulty}`,
  );

  console.log("\n## 採った問題の特徴（10/50/90 と最小〜最大。B1・B3・C1・C3）");
  printFeatureTable(problemsByLevel);
  console.log("\n## 広さごと（B2・C2）");
  printFeatureTable(
    Map.groupBy(
      problems,
      ({ difficulty, board }) => `L${difficulty} ${describeSize(board)}`,
    ),
  );
  console.log("\n## 並びの前半と後半（E2）");
  printFeatureTable(
    new Map(
      [...problemsByLevel].flatMap(([label, group]) => {
        const middle = Math.floor(group.length / 2);
        return [
          [`${label} 前半`, group.slice(0, middle)],
          [`${label} 後半`, group.slice(middle)],
        ] as const;
      }),
    ),
  );

  console.log("\n## 推論の種類（B5）と、順位相関（A5・B4）");
  for (const [label, group] of problemsByLevel) {
    console.log(`${label}: ${printReadingKinds(group)}`);
    console.log(
      `  線の長さと: ${describeCorrelations(group, "線の長さ", ["手詰まり", "先読み", "要る深さ", "数字の割合", "入口"])}`,
    );
    console.log(
      `  数字の割合と: ${describeCorrelations(group, "数字の割合", ["手詰まり", "先読み", "要る深さ", "入口"])}`,
    );
  }
  console.log(
    `マスの数とレベル: ${correlateRanks(
      problems.map(({ enclosed }) => enclosed.length),
      problems.map(({ difficulty }) => Number(difficulty)),
    ).toFixed(2)}`,
  );

  console.log("\n## 先読みの回数（C1）");
  for (const [label, group] of problemsByLevel) {
    console.log(
      `${label}: ${countBy(group, ({ analysis }) => countLoopPuzzleStalls(analysis.reading.stalls, "lookahead"))}`,
    );
  }

  console.log("\n## 盤面の向きを変えて分類し直す（A3）");
  for (const [name, transform] of Object.entries(boardTransforms)) {
    const changed = problems.filter(
      ({ difficulty, board }) =>
        assessTransformed(board, transform) !== `level-${difficulty}`,
    ).length;
    console.log(`${name}: レベルが変わる問題 ${changed}`);
  }

  console.log("\n## 輪の近さ（E3。同じ広さの全部の組）");
  failures.push(...inspectLoopDifferences(problems));
  const fingerprints = Map.groupBy(problems, ({ analysis }) =>
    JSON.stringify([analysis.reading.basicRoundCount, analysis.reading.stalls]),
  );
  const repeated = [...fingerprints.values()].filter(
    (group) => group.length > 1,
  );
  console.log(
    `手詰まりの記録が同じ問題 ${repeated.flat().length}（${countBy(repeated.flat(), ({ difficulty }) => `L${difficulty}`)}）`,
  );

  const json = readFileSync(outputPath);
  console.log(
    `\n問題集: ${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト`,
  );
  const selectionTimes = difficultyLevels
    .flatMap(({ id }) =>
      Array.from({ length: 200 }, (_, attempt) => {
        const selectedAt = performance.now();
        selectLoopPuzzleProblemForDifficulty(id, `verify-${attempt}`);
        return performance.now() - selectedAt;
      }),
    )
    .sort((left, right) => left - right);
  console.log(
    `選んで復元する時間: 平均 ${(selectionTimes.reduce((sum, value) => sum + value, 0) / selectionTimes.length).toFixed(4)} ms、p99 ${quantile(selectionTimes, 0.99).toFixed(4)} ms`,
  );

  const naiveCount = readOption("naive");
  if (naiveCount !== undefined) {
    runNaivePlays(problems, Number(naiveCount));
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

if (Bun.argv.includes("--help")) {
  console.log(usage);
} else if (Bun.argv.includes("--worker")) {
  runWorker(Bun.argv.slice(Bun.argv.indexOf("--worker") + 1));
} else if (Bun.argv.includes("--verify")) {
  verifyPool();
} else {
  await generatePool();
}
