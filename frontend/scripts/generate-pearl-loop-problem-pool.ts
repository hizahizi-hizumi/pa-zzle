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
  assessPearlLoopDifficulty,
  type PearlLoopDifficulty,
} from "@/games/pearl-loop/difficulty";
import {
  analyzePearlLoopDifficulty,
  createPearlLoopSolveWorkload,
  type PearlLoopDifficultyAnalysis,
  type PearlLoopReadingFeatures,
  type PearlLoopScaleFeatures,
} from "@/games/pearl-loop/problem/difficulty-analysis";
import {
  findCandidateConditions,
  getCandidateNumber,
} from "@/games/pearl-loop/problem/generation/candidate-stream";
import { hasEdge } from "@/games/pearl-loop/problem/generation/edge-set";
import {
  expertReadings,
  findSolutionByReading,
  type KnownReadings,
} from "@/games/pearl-loop/problem/generation/human-solver";
import { canReachPearlLoopDifficulty } from "@/games/pearl-loop/problem/generation/level-prefilter";
import type { LoopInterior } from "@/games/pearl-loop/problem/generation/loop-shape";
import {
  createDistinctLoopFilter,
  findLoopInterior,
  measureLoopDifference,
  SIMILAR_LOOP_DIFFERENCE,
} from "@/games/pearl-loop/problem/generation/loop-similarity";
import {
  type NaivePlay,
  playByDrawing,
  playByGuessing,
} from "@/games/pearl-loop/problem/generation/naive-solver";
import { createReadingBoard } from "@/games/pearl-loop/problem/generation/reading-board";
import {
  createPearlLoopProblemIdentity,
  generatePearlLoopProblem,
} from "@/games/pearl-loop/problem/generator";
import { PEARL_LOOP_GENERATOR_VERSION } from "@/games/pearl-loop/problem/problem";
import {
  listPearlLoopPoolEntries,
  type PearlLoopProblemPool,
  type PearlLoopProblemPoolEntry,
  toPearlLoopPooledProblem,
} from "@/games/pearl-loop/problem/problem-pool";
import { selectPearlLoopProblemForDifficulty } from "@/games/pearl-loop/problem-selection";
import {
  formatPearlLoopBoard,
  type PearlLoopBoard,
  parsePearlLoopBoard,
} from "@/games/pearl-loop/puzzle/board";
import { createEmptyPearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { isPearlLoopSolved } from "@/games/pearl-loop/puzzle/rules";
import { createProblemSeededRandom } from "@/games/problem-seed";

const defaultPerLevel = 500;
const maximumCandidatesPerLevel = 1_000_000;

const usage = `Usage: bun run generate:pearl-loop-pool -- [options]

レベルごとに、候補番号の順に候補を作って分類する。レベル 1 から順に、候補番号の順で、そのレベルに分類された候補を採る。
ただし、輪の内側の面の違いが、それまでに採った同じ広さの問題（全レベル。向きをそろえて比べる）のどれかと
${SIMILAR_LOOP_DIFFERENCE * 100}% 以下の候補は除く。1レベルで調べる候補は ${maximumCandidatesPerLevel} 個まで。
採る問題は候補番号だけで決まり、並列の数・区切り方・機械の速さで変わらない。

Options:
  --per-level <n>    レベルごとの問題数 (default: ${defaultPerLevel})
  --jobs <n>         並列ワーカー数 (default: 3)
  --block <n>        1つのワーカーに渡す候補数 (default: 500)
  --cache-dir <d>    調べた候補をレベルごとに <d> へ追記し、あれば読んで続きから作る
  --deadline <s>     この秒数を過ぎたら新しい候補を流さず、調べた分を残して終える（終わっていなければ終了コード 3）
  --output <path>    問題集の書き先 (default: 同梱の problem-pool.json)
  --verify           生成せず、同梱の問題集の全問を identity から作り直して盤面が同じかを確かめ、盤面から答えの数を数え、
                     分析・分類し直してレベルと持っている数が同じかを確かめ、似た輪の組を数え、分布と時間を出す
  --turn             --verify と一緒に使う。盤面を回転・反転してレベルが変わる問題を数える（検査 A3）
  --naive <n>        --verify と一緒に使う。各レベル n 問に素朴な解き方を3回ずつ当てる（検査 D1）`;

const defaultOutputPath = Bun.fileURLToPath(
  new URL("../src/games/pearl-loop/problem/problem-pool.json", import.meta.url),
);

type Features = PearlLoopScaleFeatures &
  PearlLoopReadingFeatures & { stallCount: number; lookaheadCount: number };

/**
 * 調べた候補。`outcome` は `rejected:<理由>`・`out-of-reach`（軽い読みで、そのレベルに当たらないと分かった）・
 * `invalid`・`unsupported`・`requires-trial`・`unlisted-combination`・`level-<n>` のどれか。
 * 盤面と輪の内側の面は、そのレベルに当たった候補だけに持つ。
 */
type EvaluatedCandidate = {
  index: number;
  milliseconds: number;
  outcome: string;
  rows?: string[];
  interior?: string;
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

function describeOutcome(analysis: PearlLoopDifficultyAnalysis): string {
  const assessment = assessPearlLoopDifficulty(analysis);
  switch (assessment.status) {
    case "classified":
      return `level-${assessment.difficulty}`;
    case "out-of-range":
      return assessment.reason;
    default:
      return assessment.status;
  }
}

function describeCandidate(
  difficulty: PearlLoopDifficulty,
  index: number,
): Omit<EvaluatedCandidate, "index" | "milliseconds"> {
  const result = generatePearlLoopProblem(
    createPearlLoopProblemIdentity(getCandidateNumber(difficulty, index)),
  );
  if (result.status === "rejected") {
    return { outcome: `rejected:${result.reason}` };
  }
  const { problem, interior } = result;
  if (!canReachPearlLoopDifficulty(problem.board, difficulty)) {
    return { outcome: "out-of-reach" };
  }
  const outcome = describeOutcome(analyzePearlLoopDifficulty(problem));
  return outcome === `level-${difficulty}`
    ? {
        outcome,
        rows: formatPearlLoopBoard(problem.board),
        interior: interior.join(""),
      }
    : { outcome };
}

function runWorker(args: readonly string[]): void {
  const [difficulty, start, end] = args;
  for (let index = Number(start); index < Number(end); index += 1) {
    const startedAt = performance.now();
    const description = describeCandidate(
      difficulty as PearlLoopDifficulty,
      index,
    );
    const milliseconds = Number((performance.now() - startedAt).toFixed(2));
    console.log(JSON.stringify({ index, milliseconds, ...description }));
  }
}

function parseCandidateLines(text: string): EvaluatedCandidate[] {
  return text
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line) as EvaluatedCandidate);
}

async function evaluateBlock(
  difficulty: PearlLoopDifficulty,
  start: number,
  end: number,
): Promise<string> {
  const worker = Bun.spawn(
    [
      process.execPath,
      Bun.fileURLToPath(import.meta.url),
      "--worker",
      difficulty,
      String(start),
      String(end),
    ],
    { stdout: "pipe", stderr: "inherit" },
  );
  const output = await new Response(worker.stdout).text();
  if ((await worker.exited) !== 0) {
    throw new Error(`Worker failed for level ${difficulty} from ${start}`);
  }
  return output;
}

type CandidateCache = {
  candidates: Map<number, EvaluatedCandidate>;
  append: (lines: string) => void;
};

/** 書き込みの途中で止められた行は、まだ調べていない候補として扱う。 */
function openCache(
  directory: string | undefined,
  difficulty: PearlLoopDifficulty,
): CandidateCache {
  if (directory === undefined) {
    return { candidates: new Map(), append() {} };
  }
  const path = `${directory}/level-${difficulty}.jsonl`;
  const text = existsSync(path) ? readFileSync(path, "utf8") : "";
  const completeLines = text.slice(0, text.lastIndexOf("\n") + 1);
  if (completeLines.length < text.length) {
    writeFileSync(path, completeLines);
  }
  return {
    candidates: new Map(
      parseCandidateLines(completeLines).map((candidate) => [
        candidate.index,
        candidate,
      ]),
    ),
    append: (lines) => appendFileSync(path, lines),
  };
}

type LevelSelection = {
  chosen: EvaluatedCandidate[];
  scanned: EvaluatedCandidate[];
  similarCount: number;
};

type FillOptions = {
  perLevel: number;
  jobs: number;
  block: number;
  cacheDirectory: string | undefined;
  deadline: number;
};

function parseInterior(interior: string): LoopInterior {
  return Uint8Array.from(interior, Number);
}

/** 1レベル分を採る。`keepIfDistinct` は、下のレベルで採った輪を覚えたものを渡す。期限を過ぎたら `finished` が偽になる。 */
async function fillLevel(
  difficulty: PearlLoopDifficulty,
  keepIfDistinct: ReturnType<typeof createDistinctLoopFilter>,
  { perLevel, jobs, block, cacheDirectory, deadline }: FillOptions,
): Promise<LevelSelection & { finished: boolean }> {
  const { candidates, append } = openCache(cacheDirectory, difficulty);
  const selection: LevelSelection = {
    chosen: [],
    scanned: [],
    similarCount: 0,
  };
  const startedAt = performance.now();
  let reportedAt = startedAt;

  function isFull(): boolean {
    return (
      selection.chosen.length >= perLevel ||
      selection.scanned.length >= maximumCandidatesPerLevel
    );
  }

  function report(): void {
    const seconds = ((performance.now() - startedAt) / 1000).toFixed(0);
    console.log(
      `L${difficulty} ${seconds}秒: ${selection.chosen.length}/${perLevel}問、候補 ${selection.scanned.length}`,
    );
  }

  /** 候補番号が途切れずに調べてある所まで、順に採否を決める。 */
  function scanEvaluated(): void {
    while (!isFull()) {
      const candidate = candidates.get(selection.scanned.length);
      if (!candidate) {
        break;
      }
      selection.scanned.push(candidate);
      const { rows, interior } = candidate;
      if (!rows || !interior) {
        continue;
      }
      if (keepIfDistinct(parsePearlLoopBoard(rows), parseInterior(interior))) {
        selection.chosen.push(candidate);
      } else {
        selection.similarCount += 1;
      }
    }
  }

  function needsEvaluation(start: number, end: number): boolean {
    for (let index = start; index < end; index += 1) {
      if (!candidates.has(index)) {
        return true;
      }
    }
    return false;
  }

  scanEvaluated();
  let nextStart = Math.floor(selection.scanned.length / block) * block;

  async function work(): Promise<void> {
    while (
      !isFull() &&
      performance.now() < deadline &&
      nextStart < maximumCandidatesPerLevel
    ) {
      const start = nextStart;
      const end = Math.min(start + block, maximumCandidatesPerLevel);
      nextStart = end;
      if (!needsEvaluation(start, end)) {
        continue;
      }
      const output = await evaluateBlock(difficulty, start, end);
      append(output);
      for (const candidate of parseCandidateLines(output)) {
        candidates.set(candidate.index, candidate);
      }
      scanEvaluated();
      if (performance.now() - reportedAt > 60_000) {
        reportedAt = performance.now();
        report();
      }
    }
  }

  await Promise.all(Array.from({ length: jobs }, work));
  report();
  return { ...selection, finished: isFull() };
}

function quantile(sortedValues: readonly number[], ratio: number): number {
  const position = (sortedValues.length - 1) * ratio;
  const lower = sortedValues[Math.floor(position)] ?? Number.NaN;
  const upper = sortedValues[Math.ceil(position)] ?? Number.NaN;
  return lower === upper
    ? lower
    : lower + (upper - lower) * (position - Math.floor(position));
}

function formatNumber(value: number): string {
  if (Number.isNaN(value)) {
    return "-";
  }
  if (value === Number.POSITIVE_INFINITY) {
    return "∞";
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  if (values.length === 0) {
    return "-";
  }
  const sorted = values.toSorted((left, right) => left - right);
  const percentiles = [0.1, 0.5, 0.9].map((ratio) =>
    formatNumber(quantile(sorted, ratio)),
  );
  return `${percentiles.join("/")} (${formatNumber(sorted[0]!)}〜${formatNumber(sorted.at(-1)!)})`;
}

function countBy<T>(values: readonly T[], keyOf: (value: T) => string): string {
  const counts = Map.groupBy(values, keyOf);
  return [...counts]
    .toSorted(([left], [right]) => left.localeCompare(right))
    .map(([key, members]) => `${key} ${members.length}`)
    .join("、");
}

function describeGrid({
  columns,
  rows,
}: Pick<PearlLoopBoard, "columns" | "rows">): string {
  return `${columns}×${rows}`;
}

function printYield(
  selections: ReadonlyMap<PearlLoopDifficulty, LevelSelection>,
): void {
  console.log("\n## 収率（候補番号の順に、採り終えた位置まで。E1）");
  console.log(
    "| L | 採った | 見た候補 | 候補/問 | 似た輪で除いた | CPU 秒（和） | 1候補 平均 / p95 ms | 内訳 |",
  );
  console.log("|---|---|---|---|---|---|---|---|");
  for (const [id, { chosen, scanned, similarCount }] of selections) {
    const milliseconds = scanned
      .map((candidate) => candidate.milliseconds)
      .toSorted((left, right) => left - right);
    const total = milliseconds.reduce((sum, value) => sum + value, 0);
    console.log(
      `| ${id} | ${chosen.length} | ${scanned.length} | ${formatNumber(scanned.length / Math.max(chosen.length, 1))} | ${similarCount} | ${(total / 1000).toFixed(0)} | ${formatNumber(total / Math.max(scanned.length, 1))} / ${formatNumber(quantile(milliseconds, 0.95))} | ${countBy(scanned, ({ outcome }) => outcome)} |`,
    );
  }
}

function toPoolEntry(
  difficulty: PearlLoopDifficulty,
  { index, rows }: EvaluatedCandidate,
): PearlLoopProblemPoolEntry {
  const board = parsePearlLoopBoard(rows ?? []);
  const analysis = analyzePearlLoopDifficulty({ board });
  if (analysis.status !== "analyzed") {
    throw new Error(`L${difficulty} ${index}: ${analysis.status}`);
  }
  const features = collectFeatures(analysis);
  return [
    getCandidateNumber(difficulty, index),
    board.columns,
    (rows ?? []).join(""),
    features.threadCount,
    features.roundCount,
    features.stallCount,
    features.lookaheadCount,
  ];
}

/** 1問を1行にして、差分を読みやすくする。 */
function formatPoolJson({
  generatorVersion,
  levels,
}: PearlLoopProblemPool): string {
  const formattedLevels = difficultyLevels.map(({ id }) => {
    const lines = levels[id].map((entry) => `      ${JSON.stringify(entry)}`);
    return `    "${id}": [\n${lines.join(",\n")}\n    ]`;
  });
  return `{\n  "generatorVersion": ${JSON.stringify(generatorVersion)},\n  "levels": {\n${formattedLevels.join(",\n")}\n  }\n}\n`;
}

async function generatePool(): Promise<void> {
  const deadlineSeconds = readOption("deadline");
  const cacheDirectory = readOption("cache-dir");
  if (cacheDirectory !== undefined) {
    mkdirSync(cacheDirectory, { recursive: true });
  }
  const options: FillOptions = {
    perLevel: readPositiveInteger("per-level", defaultPerLevel),
    jobs: readPositiveInteger("jobs", 3),
    block: readPositiveInteger("block", 500),
    cacheDirectory,
    deadline:
      deadlineSeconds === undefined
        ? Number.POSITIVE_INFINITY
        : performance.now() + Number(deadlineSeconds) * 1000,
  };
  const keepIfDistinct = createDistinctLoopFilter();
  const selections = new Map<PearlLoopDifficulty, LevelSelection>();
  for (const { id } of difficultyLevels) {
    const { finished, ...selection } = await fillLevel(
      id,
      keepIfDistinct,
      options,
    );
    if (!finished) {
      console.log(
        "期限を過ぎたので止める。同じ --cache-dir で続きから作れる。",
      );
      process.exit(3);
    }
    selections.set(id, selection);
  }

  const levels = Object.fromEntries(
    [...selections].map(([id, { chosen }]) => [
      id,
      chosen.map((candidate) => toPoolEntry(id, candidate)),
    ]),
  ) as unknown as PearlLoopProblemPool["levels"];
  writeFileSync(
    readOption("output") ?? defaultOutputPath,
    formatPoolJson({ generatorVersion: PEARL_LOOP_GENERATOR_VERSION, levels }),
  );
  printYield(selections);
  for (const [id, { chosen }] of selections) {
    if (chosen.length < options.perLevel) {
      console.log(
        `L${id}: 候補の上限まで調べて ${chosen.length} 問しか採れなかった`,
      );
    }
  }
}

function collectFeatures({
  scale,
  reading,
  stalls,
}: Extract<PearlLoopDifficultyAnalysis, { status: "analyzed" }>): Features {
  return {
    ...scale,
    ...reading,
    stallCount: stalls.length,
    lookaheadCount: stalls.filter(({ reading: name }) => name === "lookahead")
      .length,
  };
}

const featureLabels = {
  threadCount: "輪の糸",
  pearlCount: "真珠",
  blackPearlCount: "黒",
  pearlDensity: "真珠の割合",
  entryRatio: "入口",
  openingPearlRatio: "見ただけで決まる真珠",
  basicRemainder: "基本だけで残る",
  loopRemainder: "輪だけで残る",
  pairRemainder: "見比べだけで残る",
  noviceRemainder: "輪と見比べで残る",
  expertRemainder: "慣れた人で残る",
  expertWithoutPairRemainder: "慣れた人の見比べ無しで残る",
  loopOnlyDepth: "深さ（輪だけ）",
  noviceDepth: "深さ（輪と見比べ）",
  loopBlindDepth: "深さ（先で輪を見ない）",
  expertDepth: "深さ（慣れた人）",
  headDepth: "深さ（頭の中でも読む）",
  headStageCount: "段（頭の中でも読む）",
  stageCount: "段",
  heldEdgeCount: "頭の中で決まる境目",
  usefulGuessRatio: "見つけにくさ",
  luckyGuessRatio: "当てて終わる",
  roundCount: "基本の回",
  stallCount: "手詰まり",
  lookaheadCount: "先読み",
} as const satisfies Record<keyof Features, string>;

const featureKeys = Object.keys(featureLabels) as (keyof Features)[];

/** 特徴を行、`groups` を列にする。 */
function printFeatureTable(groups: ReadonlyMap<string, readonly Features[]>) {
  const names = [...groups].map(([name, { length }]) => `${name}（${length}）`);
  console.log(`| 特徴 | ${names.join(" | ")} |`);
  console.log(`|---|${names.map(() => "---").join("|")}|`);
  for (const key of featureKeys) {
    const cells = [...groups.values()].map((features) =>
      describeDistribution(features.map((feature) => feature[key])),
    );
    console.log(`| ${featureLabels[key]} | ${cells.join(" | ")} |`);
  }
}

function rank(values: readonly number[]): number[] {
  return values.map((value) => {
    const below = values.filter((other) => other < value).length;
    const same = values.filter((other) => other === value).length;
    return below + (same - 1) / 2;
  });
}

/** 順位相関。どちらかが全部同じ値なら求まらない。 */
function correlateRanks(
  one: readonly number[],
  other: readonly number[],
): number {
  const oneRanks = rank(one);
  const otherRanks = rank(other);
  const mean = (one.length - 1) / 2;
  function sumProducts(left: readonly number[], right: readonly number[]) {
    return left.reduce(
      (sum, value, index) => sum + (value - mean) * (right[index]! - mean),
      0,
    );
  }
  return (
    sumProducts(oneRanks, otherRanks) /
    Math.sqrt(
      sumProducts(oneRanks, oneRanks) * sumProducts(otherRanks, otherRanks),
    )
  );
}

const correlatedPairs = [
  ["entryRatio", "stageCount"],
  ["stageCount", "luckyGuessRatio"],
  ["noviceDepth", "stageCount"],
  ["threadCount", "stageCount"],
  ["threadCount", "noviceDepth"],
  ["threadCount", "luckyGuessRatio"],
  ["threadCount", "stallCount"],
  ["blackPearlCount", "stallCount"],
  ["blackPearlCount", "lookaheadCount"],
] as const satisfies readonly (readonly [keyof Features, keyof Features])[];

type VerifiedProblem = {
  difficulty: PearlLoopDifficulty;
  label: string;
  entry: PearlLoopProblemPoolEntry;
  board: PearlLoopBoard;
  features: Features;
  stalls: Extract<
    PearlLoopDifficultyAnalysis,
    { status: "analyzed" }
  >["stalls"];
  interior: LoopInterior;
};

const elapsedByStep = { regenerate: 0, analyze: 0 };

function measureStep<T>(step: keyof typeof elapsedByStep, run: () => T): T {
  const startedAt = performance.now();
  const value = run();
  elapsedByStep[step] += performance.now() - startedAt;
  return value;
}

/** 1問を、生成のときの記録を使わずに確かめ直す。 */
function verifyEntry(
  difficulty: PearlLoopDifficulty,
  entry: PearlLoopProblemPoolEntry,
  failures: string[],
): VerifiedProblem | null {
  const label = `L${difficulty} ${entry[0]}`;
  const { problem, workload } = toPearlLoopPooledProblem(entry);
  const { board } = problem;
  const regenerated = measureStep("regenerate", () =>
    generatePearlLoopProblem(createPearlLoopProblemIdentity(entry[0])),
  );
  if (
    regenerated.status !== "generated" ||
    formatPearlLoopBoard(regenerated.problem.board).join("") !== entry[2] ||
    regenerated.problem.board.columns !== entry[1]
  ) {
    failures.push(`${label}: identity から同じ盤面が作れない`);
  }

  const analysis = measureStep("analyze", () =>
    analyzePearlLoopDifficulty(problem),
  );
  const outcome = describeOutcome(analysis);
  if (outcome !== `level-${difficulty}`) {
    failures.push(`${label}: 分類し直すと ${outcome}`);
  }
  const solution = findSolutionByReading(createReadingBoard(board));
  if (analysis.status !== "analyzed" || solution === null) {
    return null;
  }
  const edgeStates = createEmptyPearlLoopEdgeStates(board).map((_, edge) =>
    hasEdge(solution, edge) ? ("thread" as const) : null,
  );
  if (!isPearlLoopSolved(board, edgeStates)) {
    failures.push(`${label}: 解がプレイ側の判定を通らない`);
  }
  const features = collectFeatures(analysis);
  const heldCounts = entry.slice(3);
  const measuredCounts = [
    features.threadCount,
    features.roundCount,
    features.stallCount,
    features.lookaheadCount,
  ];
  if (
    heldCounts.join() !== measuredCounts.join() ||
    !Bun.deepEquals(workload, {
      ...createPearlLoopSolveWorkload(analysis),
      roundCount: features.roundCount,
      stallCount: features.stallCount,
      lookaheadCount: features.lookaheadCount,
    })
  ) {
    failures.push(`${label}: 持っている数が、測り直した値と合わない`);
  }
  return {
    difficulty,
    label,
    entry,
    board,
    features,
    stalls: analysis.stalls,
    interior: findLoopInterior(board, solution),
  };
}

/** 同じ広さの全部の組を比べ、似た輪の組を挙げる。 */
function countSimilarPairs(
  problems: readonly VerifiedProblem[],
  failures: string[],
): void {
  console.log(
    "\n## 輪の内側の面の違い（E3。同じ広さの全部の組、向きをそろえる）",
  );
  for (const [size, group] of Map.groupBy(problems, ({ board }) =>
    describeGrid(board),
  )) {
    const differences = group.flatMap((one, index) =>
      group.slice(index + 1).map((other) => ({
        pair: `${one.label} と ${other.label}`,
        difference: measureLoopDifference(
          one.board,
          one.interior,
          other.interior,
        ),
      })),
    );
    const similar = differences.filter(
      ({ difference }) => difference <= SIMILAR_LOOP_DIFFERENCE,
    );
    failures.push(...similar.map(({ pair }) => `${pair}: 輪が似ている`));
    console.log(
      `${size}: ${group.length}問、似た組 ${similar.length}、違い ${describeDistribution(differences.map(({ difference }) => difference))}`,
    );
  }
}

/** 盤面を90度回した行。 */
function turnRows(rows: readonly string[]): string[] {
  return Array.from(rows[0] ?? "", (_, column) =>
    rows
      .map((row) => row[column])
      .toReversed()
      .join(""),
  );
}

function countTurnedChanges(problems: readonly VerifiedProblem[]): void {
  console.log("\n## 盤面の向きを変えて分類し直す（A3）");
  for (const [id, group] of Map.groupBy(
    problems,
    ({ difficulty }) => difficulty,
  )) {
    const changed = group.filter(({ board }) => {
      const rows = formatPearlLoopBoard(board);
      return [turnRows(rows), turnRows(turnRows(rows)), rows.toReversed()].some(
        (turned) =>
          describeOutcome(
            analyzePearlLoopDifficulty({ board: parsePearlLoopBoard(turned) }),
          ) !== `level-${id}`,
      );
    });
    console.log(`L${id}: レベルが変わる問題 ${changed.length}/${group.length}`);
  }
}

const naivePlays = [
  ["読まずに引く", null],
  ["基本の読みと当て推量", []],
  ["輪と見比べと当て推量", ["loop", "pair"]],
  ["慣れた人の読みと当て推量", expertReadings],
] as const satisfies readonly (readonly [string, KnownReadings | null])[];

function runNaivePlays(
  problems: readonly VerifiedProblem[],
  problemsPerLevel: number,
): void {
  const attemptCount = 3;
  const maximumUndoCount = 60;
  const threadLimitFactor = 5;
  console.log(
    `\n## 素朴な解き方（D1。各レベルの先頭から ${problemsPerLevel} 問 × ${attemptCount} 回。戻すのは ${maximumUndoCount} 回まで、読まずに引くのは輪の長さの ${threadLimitFactor} 倍まで）`,
  );
  console.log("| L | 解き方 | 解けた割合 | 戻した回数 |");
  console.log("|---|---|---|---|");
  for (const [id, group] of Map.groupBy(
    problems,
    ({ difficulty }) => difficulty,
  )) {
    for (const [name, known] of naivePlays) {
      const plays = group
        .slice(0, problemsPerLevel)
        .flatMap(({ entry, board, features }) =>
          Array.from({ length: attemptCount }, (_, attempt): NaivePlay => {
            const readingBoard = createReadingBoard(board);
            const random = createProblemSeededRandom(
              `pearl-loop-naive:${entry[0]}:${name}:${attempt}`,
            );
            return known === null
              ? playByDrawing(
                  readingBoard,
                  features.threadCount * threadLimitFactor,
                  random,
                )
              : playByGuessing(readingBoard, known, maximumUndoCount, random);
          }),
        );
      const solvedCount = plays.filter(({ solved }) => solved).length;
      console.log(
        `| ${id} | ${name} | ${formatNumber(solvedCount / plays.length)} | ${describeDistribution(plays.map(({ undoCount }) => undoCount))} |`,
      );
    }
  }
}

function printDistributions(problems: readonly VerifiedProblem[]): void {
  function groupFeatures(
    keyOf: (problem: VerifiedProblem) => string,
  ): Map<string, Features[]> {
    return new Map(
      [...Map.groupBy(problems, keyOf)].map(([key, group]) => [
        key,
        group.map(({ features }) => features),
      ]),
    );
  }

  console.log("\n## 特徴（10/50/90 と最小〜最大。B1・B3・C1・C3）");
  printFeatureTable(groupFeatures(({ difficulty }) => `L${difficulty}`));
  console.log("\n## 広さごとの特徴（B2・C2）");
  printFeatureTable(
    groupFeatures(
      ({ difficulty, board }) => `L${difficulty} ${describeGrid(board)}`,
    ),
  );

  console.log("\n## 読みの種類・順位相関・生成条件・並び（B4・B5・A5・E2）");
  for (const [id, group] of Map.groupBy(
    problems,
    ({ difficulty }) => difficulty,
  )) {
    const uses = countBy(
      group.flatMap(({ stalls }) => [
        ...new Set(
          stalls.map(({ reading, depth }) =>
            reading === "lookahead" ? `${depth}手先` : reading,
          ),
        ),
      ]),
      (name) => name,
    );
    const correlations = correlatedPairs.map(([one, other]) => {
      const correlation = correlateRanks(
        group.map(({ features }) => features[one]),
        group.map(({ features }) => features[other]),
      );
      return `${featureLabels[one]}と${featureLabels[other]} ${formatNumber(correlation)}`;
    });
    const conditions = group.map(({ entry }) =>
      findCandidateConditions(entry[0]),
    );
    const middle = Math.floor(group.length / 2);
    const halves = [group.slice(0, middle), group.slice(middle)].map((half) =>
      describeDistribution(half.map(({ features }) => features.stallCount)),
    );
    console.log(`L${id} ${group.length}問`);
    console.log(`  その読みで進んだ手詰まりのある問題: ${uses || "なし"}`);
    console.log(`  順位相関: ${correlations.join("、")}`);
    console.log(
      `  広さ ${countBy(group, ({ board }) => describeGrid(board))}。外し方 ${countBy(conditions, (condition) => `${condition?.check}/${condition?.keptPearlRatio}`)}。内側 ${countBy(conditions, (condition) => String(condition?.insideShare))}`,
    );
    console.log(`  手詰まり: 前半 ${halves[0]}、後半 ${halves[1]}`);
    console.log(
      `  黒い真珠の数: ${countBy(group, ({ features }) => String(features.blackPearlCount))}`,
    );
    console.log(
      `  手詰まりの並び: ${new Set(group.map(({ stalls }) => stalls.map(({ reading, depth }) => `${reading}${depth}`).join())).size} 種類`,
    );
  }
}

function verifyPool(): void {
  const startedAt = performance.now();
  const failures: string[] = [];
  const problems = difficultyLevels.flatMap(({ id }) => {
    const entries = listPearlLoopPoolEntries(id);
    const isOrdered = entries.every(
      ([candidateNumber], position) =>
        position === 0 || entries[position - 1]![0] < candidateNumber,
    );
    if (!isOrdered) {
      failures.push(`L${id}: 候補番号の順に並んでいない`);
    }
    return entries.flatMap((entry) => verifyEntry(id, entry, failures) ?? []);
  });

  printDistributions(problems);
  countSimilarPairs(problems, failures);
  if (Bun.argv.includes("--turn")) {
    countTurnedChanges(problems);
  }
  const naiveCount = readOption("naive");
  if (naiveCount !== undefined) {
    runNaivePlays(problems, Number(naiveCount));
  }

  const json = readFileSync(defaultOutputPath);
  console.log(
    `\n問題集: ${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト`,
  );
  const selectionTimes = difficultyLevels.flatMap(({ id }) =>
    Array.from({ length: 200 }, (_, attempt) => {
      const selectedAt = performance.now();
      selectPearlLoopProblemForDifficulty(id, `verify-${attempt}`);
      return performance.now() - selectedAt;
    }),
  );
  console.log(`選んで復元する時間: ${describeDistribution(selectionTimes)} ms`);
  console.log(
    `作り直し ${(elapsedByStep.regenerate / 1000).toFixed(1)} 秒、数え上げと分析 ${(elapsedByStep.analyze / 1000).toFixed(1)} 秒、全体 ${((performance.now() - startedAt) / 1000).toFixed(1)} 秒`,
  );
  if (failures.length > 0) {
    console.error(failures.join("\n"));
    console.error(`--verify: 不一致 ${failures.length} 件`);
    process.exit(1);
  }
  console.log(`--verify: ${problems.length} 問、不一致 0 件`);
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
