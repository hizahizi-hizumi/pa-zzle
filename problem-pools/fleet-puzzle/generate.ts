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
  assessFleetPuzzleDifficulty,
  type FleetPuzzleDifficulty,
  type FleetPuzzleFleetGroup,
  listFleetPuzzleFleetGroups,
  listFleetPuzzleGenerationConditions,
} from "@/games/fleet-puzzle/difficulty";
import {
  analyzeFleetPuzzleDifficulty,
  createFleetPuzzleSolveWorkload,
  type FleetPuzzleDifficultyAnalysis,
  summarizeFleetPuzzleStalls,
} from "@/games/fleet-puzzle/problem/difficulty-analysis";
import {
  type CellSet,
  countCells,
  listCells,
  toCellSet,
} from "@/games/fleet-puzzle/problem/generation/cell-set";
import { countFleetPuzzleSolutions } from "@/games/fleet-puzzle/problem/generation/exact-solver";
import { traceFleetPuzzleHumanSolve } from "@/games/fleet-puzzle/problem/generation/human-solver";
import { playFleetPuzzleByGuessing } from "@/games/fleet-puzzle/problem/generation/naive-solver";
import { createFleetPuzzleReadingBoard } from "@/games/fleet-puzzle/problem/generation/reading-board";
import { generateFleetPuzzleProblem } from "@/games/fleet-puzzle/problem/generator";
import {
  FLEET_PUZZLE_GENERATOR_VERSION,
  type FleetPuzzleProblemIdentity,
} from "@/games/fleet-puzzle/problem/problem";
import {
  type FleetPuzzleProblemPool,
  type FleetPuzzleProblemPoolEntry,
  listFleetPuzzlePoolEntries,
  toFleetPuzzlePoolEntry,
  toFleetPuzzlePooledProblem,
  toFleetPuzzlePoolIdentity,
} from "@/games/fleet-puzzle/problem/problem-pool";
import { selectFleetPuzzleProblemForDifficulty } from "@/games/fleet-puzzle/problem-selection";
import {
  type FleetPuzzleBoard,
  type FleetPuzzleGiven,
  formatFleetPuzzleBoard,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import { isFleetPuzzleSolved } from "@/games/fleet-puzzle/puzzle/rules";
import { createProblemSeededRandom } from "@/games/problem-seed";

const defaultPerLevel = 500;
const candidatesPerLevel = 1_000_000;

/** 船の配置の違い（片方にだけある船のマスの数）がこれ以下の問題は、見分けがつかないので問題集に並べない。 */
const closeLayoutDifference = 2;

const usage = `Usage: bun run --cwd problem-pools generate fleet-puzzle [options]

レベルごとに、盤面の大きさ・船の一覧・見せるマスの選び方（listFleetPuzzleGenerationConditions）を候補番号の順に巡回して
候補を作り、分析・分類する。レベル 1 から順に、大きさと船の一覧の組を順番に回し、組の中は候補番号の順で、そのレベルに
分類された候補を採る。ただし、回転・反転でそろえて、船の配置の違いが${closeLayoutDifference}マス以下の問題か、船の一覧と外の数字が
同じ問題が、すでに採った問題（ほかのレベルも含む）にある候補は除く。

Options:
  --per-level <n>    レベルごとの問題数 (default: ${defaultPerLevel})
  --jobs <n>         並列ワーカー数 (default: 3)
  --block <n>        1つのワーカーに渡す候補数 (default: 50)
  --cache-dir <d>    調べた候補をレベルごとに <d> へ追記し、あれば読んで続きから作る
  --deadline <s>     この秒数を過ぎたら新しい候補を流さず、調べた分を残して終える（終わっていなければ終了コード 3）
  --verify           生成せず、同梱の問題集の全問を identity から作り直して盤面が同じかを確かめ、盤面から答えの数・レベル・作業の量を
                     求め直し、近い問題と並びを全問から数え直して、分布・生成条件の内訳・JSON の大きさ・選択時間を出す
  --variants         --verify と一緒に使う。読みの数え方・見比べる組の上限・盤面の向きを変えて全問を分類し直す（検査 A3）
  --naive <n>        --verify と一緒に使う。各レベル n 問に素朴な解き方を3回ずつ当てる（検査 D1）`;

const outputPath = new URL(
  "../../frontend/src/games/fleet-puzzle/problem/problem-pool.json",
  import.meta.url,
);

/** 分類に使う特徴と、分布を見るための特徴。 */
type ProblemFeatures = {
  size: number;
  shipCellCount: number;
  givenCount: number;
  shownShipCellCount: number;
  zeroClueCount: number;
  shapeCount: number;
  continuationCount: number;
  placementCount: number;
  lineFillingCount: number;
  oneStepCount: number;
  oneStepFleetCount: number;
  lookaheadCount: number;
  deepLookaheadCount: number;
  fleetReadingTotal: number;
  stallTotal: number;
  entryRatio: number;
  narrowestTrialRatio: number;
};

/** 調べた候補。`outcome` は `invalid`・`unsupported`・`requires-trial`・`unlisted`・`level-<n>` のどれか。 */
type Candidate = {
  index: number;
  milliseconds: number;
  outcome: string;
  board: string;
  ships: readonly number[];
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
  difficulty: FleetPuzzleDifficulty,
  index: number,
): FleetPuzzleProblemIdentity {
  const conditions = listFleetPuzzleGenerationConditions(difficulty);
  return {
    generatorVersion: FLEET_PUZZLE_GENERATOR_VERSION,
    seed: String(Number(difficulty) * candidatesPerLevel + index),
    conditions: conditions[index % conditions.length]!,
  };
}

function describeOutcome(analysis: FleetPuzzleDifficultyAnalysis): string {
  const assessment = assessFleetPuzzleDifficulty(analysis);
  switch (assessment.status) {
    case "classified":
      return `level-${assessment.difficulty}`;
    case "out-of-range":
      return assessment.reason === "requires-trial"
        ? "requires-trial"
        : "unlisted";
    default:
      return assessment.status;
  }
}

function evaluateCandidate(
  difficulty: FleetPuzzleDifficulty,
  index: number,
): Candidate {
  const startedAt = performance.now();
  const { problem } = generateFleetPuzzleProblem(
    createIdentity(difficulty, index),
  );
  const outcome = describeOutcome(analyzeFleetPuzzleDifficulty(problem));
  const milliseconds = performance.now() - startedAt;
  const { reading } = traceFleetPuzzleHumanSolve(
    createFleetPuzzleReadingBoard(problem.board),
  );
  return {
    index,
    milliseconds,
    outcome,
    board: formatFleetPuzzleBoard(problem.board),
    ships: listCells(reading.ships),
  };
}

/**
 * 大きさと船の一覧の組は、どのレベルでも候補番号の順に1つずつ巡る（listFleetPuzzleGenerationConditions）ので、
 * 組の中の `order` 番目の候補の番号は、組の数ごとに現れる。
 */
function toCandidateIndex(
  difficulty: FleetPuzzleDifficulty,
  groupPosition: number,
  order: number,
): number {
  return groupPosition + listFleetPuzzleFleetGroups(difficulty).length * order;
}

/** 1つのワーカーが調べる、組の中で続いた候補。 */
type Batch = {
  difficulty: FleetPuzzleDifficulty;
  groupPosition: number;
  startOrder: number;
  count: number;
};

function listBatchIndices({
  difficulty,
  groupPosition,
  startOrder,
  count,
}: Batch): number[] {
  return Array.from({ length: count }, (_, offset) =>
    toCandidateIndex(difficulty, groupPosition, startOrder + offset),
  );
}

function runWorker(encodedBatch: string): void {
  const batch = JSON.parse(encodedBatch) as Batch;
  for (const index of listBatchIndices(batch)) {
    console.log(JSON.stringify(evaluateCandidate(batch.difficulty, index)));
  }
}

async function runBatch(batch: Batch): Promise<Candidate[]> {
  const worker = Bun.spawn(
    [
      process.execPath,
      Bun.fileURLToPath(import.meta.url),
      "--worker",
      JSON.stringify(batch),
    ],
    { stdout: "pipe", stderr: "inherit" },
  );
  const output = await new Response(worker.stdout).text();
  if ((await worker.exited) !== 0) {
    throw new Error(`Worker failed: ${JSON.stringify(batch)}`);
  }
  return output
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as Candidate);
}

type CellTransform = (row: number, column: number) => [number, number];

function listSymmetryTransforms(size: number): CellTransform[] {
  const last = size - 1;
  return [
    (row, column) => [row, column],
    (row, column) => [column, last - row],
    (row, column) => [last - row, last - column],
    (row, column) => [last - column, row],
    (row, column) => [row, last - column],
    (row, column) => [last - row, column],
    (row, column) => [column, row],
    (row, column) => [last - column, last - row],
  ];
}

/** 回転・反転の8通りに移した船のマス。 */
function listLayoutOrientations(
  size: number,
  ships: readonly number[],
): CellSet[] {
  return listSymmetryTransforms(size).map((transform) =>
    toCellSet(
      ships.map((cellIndex) => {
        const [row, column] = transform(
          Math.floor(cellIndex / size),
          cellIndex % size,
        );
        return row * size + column;
      }),
    ),
  );
}

/** 船の一覧と外の数字を、回転・反転でそろえた値。 */
function createClueKey({
  fleet,
  rowClues,
  columnClues,
}: FleetPuzzleBoard): string {
  const orientations = [
    [rowClues, columnClues],
    [columnClues, rowClues],
  ].flatMap(([rows, columns]) =>
    [rows!, rows!.toReversed()].flatMap((orderedRows) =>
      [columns!, columns!.toReversed()].map(
        (orderedColumns) =>
          `${orderedRows.join("")}|${orderedColumns.join("")}`,
      ),
    ),
  );
  return `${fleet.join("")}|${orientations.sort()[0]}`;
}

function toFleetGroupKey({ size, fleet }: FleetPuzzleFleetGroup): string {
  return `${size}/${fleet}`;
}

/** `scanned` は、組ごとの、最後に採った候補までに調べた候補。 */
type LevelSelection = {
  chosen: Candidate[];
  scanned: Candidate[][];
  duplicateCount: number;
};

type CandidateGroups = readonly (readonly Candidate[])[];

/**
 * レベル 1 から順に、大きさと船の一覧の組を順番に回し、組の中は候補番号の順で採る。
 * 採った問題のどれかと {@link closeLayoutDifference} マス以下しか配置が違わない候補と、船の一覧と外の数字が同じ候補は除く。
 */
function selectProblems(
  groupsByLevel: ReadonlyMap<FleetPuzzleDifficulty, CandidateGroups>,
  perLevel: number,
): Map<FleetPuzzleDifficulty, LevelSelection> {
  const takenLayoutsBySize = new Map<number, CellSet[]>();
  const takenClueKeys = new Set<string>();

  function take(candidate: Candidate): boolean {
    const board = parseFleetPuzzleBoard(candidate.board);
    const clueKey = createClueKey(board);
    const layouts = takenLayoutsBySize.get(board.size) ?? [];
    const orientations = listLayoutOrientations(board.size, candidate.ships);
    const isClose =
      takenClueKeys.has(clueKey) ||
      layouts.some((layout) =>
        orientations.some(
          (orientation) =>
            countCells(layout ^ orientation) <= closeLayoutDifference,
        ),
      );
    if (isClose) {
      return false;
    }
    takenClueKeys.add(clueKey);
    takenLayoutsBySize.set(board.size, [
      ...layouts,
      toCellSet(candidate.ships),
    ]);
    return true;
  }

  const selections = new Map<FleetPuzzleDifficulty, LevelSelection>();
  for (const [id, groups] of groupsByLevel) {
    const scannedCounts = groups.map(() => 0);
    const chosen: Candidate[] = [];
    let duplicateCount = 0;

    /** 組の、まだ見ていない候補から次に採る問題。調べた候補を見終えたら `null`。 */
    function chooseNext(groupPosition: number): Candidate | null {
      const group = groups[groupPosition]!;
      while (scannedCounts[groupPosition]! < group.length) {
        const candidate = group[scannedCounts[groupPosition]!]!;
        scannedCounts[groupPosition]! += 1;
        if (candidate.outcome !== `level-${id}`) {
          continue;
        }
        if (take(candidate)) {
          return candidate;
        }
        duplicateCount += 1;
      }
      return null;
    }

    while (chosen.length < perLevel) {
      const candidate = chooseNext(chosen.length % groups.length);
      if (candidate === null) {
        break;
      }
      chosen.push(candidate);
    }
    selections.set(id, {
      chosen,
      scanned: groups.map((group, position) =>
        group.slice(0, scannedCounts[position]),
      ),
      duplicateCount,
    });
  }
  return selections;
}

function readCache(
  cacheDirectory: string | undefined,
  difficulty: FleetPuzzleDifficulty,
): Map<number, Candidate> {
  const candidates = new Map<number, Candidate>();
  if (cacheDirectory === undefined) {
    return candidates;
  }
  const path = `${cacheDirectory}/level-${difficulty}.jsonl`;
  if (existsSync(path)) {
    for (const line of readFileSync(path, "utf8").split("\n")) {
      if (line.length > 0) {
        const candidate = JSON.parse(line) as Candidate;
        candidates.set(candidate.index, candidate);
      }
    }
  }
  return candidates;
}

/** 組の、最初から途切れずに調べ終えた候補。 */
function listContiguousCandidates(
  difficulty: FleetPuzzleDifficulty,
  groupPosition: number,
  candidates: ReadonlyMap<number, Candidate>,
): Candidate[] {
  const contiguous: Candidate[] = [];
  let next: Candidate | undefined;
  do {
    next = candidates.get(
      toCandidateIndex(difficulty, groupPosition, contiguous.length),
    );
    if (next) {
      contiguous.push(next);
    }
  } while (next);
  return contiguous;
}

function toCandidateGroups(
  difficulty: FleetPuzzleDifficulty,
  candidates: ReadonlyMap<number, Candidate>,
): CandidateGroups {
  return listFleetPuzzleFleetGroups(difficulty).map((_, groupPosition) =>
    listContiguousCandidates(difficulty, groupPosition, candidates),
  );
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

function formatNumber(value: number): string {
  if (Number.isInteger(value)) {
    return String(value);
  }
  return value < 1 ? value.toPrecision(2) : value.toFixed(1);
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const sorted = values
    .filter((value) => !Number.isNaN(value))
    .sort((left, right) => left - right);
  if (sorted.length === 0) {
    return "—";
  }
  return `${[0.1, 0.5, 0.9].map((ratio) => formatNumber(quantile(sorted, ratio))).join("/")} (${formatNumber(sorted[0]!)}〜${formatNumber(sorted.at(-1)!)})`;
}

function rankValues(values: readonly number[]): number[] {
  const order = values
    .map((value, index) => ({ value, index }))
    .sort((left, right) => left.value - right.value);
  const ranks = new Array<number>(values.length);
  for (let start = 0; start < order.length; ) {
    let end = start;
    while (end < order.length && order[end]!.value === order[start]!.value) {
      end += 1;
    }
    for (let position = start; position < end; position += 1) {
      ranks[order[position]!.index] = (start + end - 1) / 2;
    }
    start = end;
  }
  return ranks;
}

/** 順位相関（スピアマン）。どちらかが全部同じ値なら `—`。 */
function describeRankCorrelation(
  left: readonly number[],
  right: readonly number[],
): string {
  const [leftRanks, rightRanks] = [rankValues(left), rankValues(right)];
  const mean = (left.length - 1) / 2;
  let product = 0;
  let leftSquares = 0;
  let rightSquares = 0;
  for (const [index, leftRank] of leftRanks.entries()) {
    const leftDeviation = leftRank - mean;
    const rightDeviation = rightRanks[index]! - mean;
    product += leftDeviation * rightDeviation;
    leftSquares += leftDeviation ** 2;
    rightSquares += rightDeviation ** 2;
  }
  return leftSquares === 0 || rightSquares === 0
    ? "—"
    : (product / Math.sqrt(leftSquares * rightSquares)).toFixed(2);
}

const featureLabels = {
  size: "一辺",
  shipCellCount: "船のマス",
  givenCount: "見せる数",
  shownShipCellCount: "見せる船",
  zeroClueCount: "0の行と列",
  shapeCount: "形",
  continuationCount: "続き方",
  placementCount: "置き場所",
  lineFillingCount: "1行の埋め方",
  oneStepCount: "1手先",
  oneStepFleetCount: "1手先・一覧",
  lookaheadCount: "先読み",
  deepLookaheadCount: "2手先",
  fleetReadingTotal: "一覧（終盤も）",
  stallTotal: "手詰まり（終盤も）",
  entryRatio: "入口",
  narrowestTrialRatio: "見つけにくさ",
} as const satisfies Record<keyof ProblemFeatures, string>;

function printFeatureTable(
  rows: ReadonlyMap<string, readonly ProblemFeatures[]>,
): void {
  const keys = Object.keys(featureLabels) as (keyof ProblemFeatures)[];
  console.log(
    `| L | 件数 | ${keys.map((key) => featureLabels[key]).join(" | ")} |`,
  );
  console.log(`|---|---|${keys.map(() => "---").join("|")}|`);
  for (const [label, features] of rows) {
    console.log(
      `| ${label} | ${features.length} | ${keys
        .map((key) =>
          describeDistribution(features.map((feature) => feature[key])),
        )
        .join(" | ")} |`,
    );
  }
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

function isHit(
  difficulty: FleetPuzzleDifficulty,
  { outcome }: Candidate,
): boolean {
  return outcome === `level-${difficulty}`;
}

function printGenerationReport(
  selections: ReadonlyMap<FleetPuzzleDifficulty, LevelSelection>,
): void {
  console.log("\n## 収率（組ごとの、最後に採った候補まで。E1）");
  console.log(
    "| L | 採った | 見た候補 | 当たり | 内訳 | 似た問題で除いた | CPU 秒（和） | CPU 秒/問 | 1候補 p50 / p95 / 最大 ms |",
  );
  console.log("|---|---|---|---|---|---|---|---|---|");
  for (const [id, selection] of selections) {
    const scanned = selection.scanned.flat();
    const milliseconds = scanned
      .map(({ milliseconds: value }) => value)
      .sort((left, right) => left - right);
    const total = milliseconds.reduce((sum, value) => sum + value, 0) / 1000;
    const chosenCount = selection.chosen.length;
    const hitCount = scanned.filter((candidate) => isHit(id, candidate)).length;
    console.log(
      `| ${id} | ${chosenCount} | ${scanned.length} | ${hitCount}（${(hitCount / scanned.length).toFixed(3)}） | ${countBy(scanned, ({ outcome }) => outcome)} | ${selection.duplicateCount} | ${total.toFixed(0)} | ${(total / chosenCount).toFixed(3)} | ${[0.5, 0.95, 1].map((ratio) => quantile(milliseconds, ratio).toFixed(0)).join(" / ")} |`,
    );
  }

  console.log("\n## 大きさと船の一覧の組ごとの当たり / 候補（E2）");
  for (const [id, { scanned }] of selections) {
    const groups = listFleetPuzzleFleetGroups(id).map(
      function describeGroup(group, position) {
        const candidates = scanned[position]!;
        const hitCount = candidates.filter((candidate) =>
          isHit(id, candidate),
        ).length;
        return `${toFleetGroupKey(group)} ${hitCount}/${candidates.length}（${(hitCount / candidates.length).toFixed(2)}）`;
      },
    );
    console.log(`L${id}: ${groups.join("、")}`);
  }
}

async function generatePool(): Promise<void> {
  const perLevel = readPositiveInteger("per-level", defaultPerLevel);
  const jobs = readPositiveInteger("jobs", 3);
  const block = readPositiveInteger("block", 50);
  const deadlineSeconds = readOption("deadline");
  const deadline =
    deadlineSeconds === undefined
      ? Number.POSITIVE_INFINITY
      : performance.now() + Number(deadlineSeconds) * 1000;
  const cacheDirectory = readOption("cache-dir");
  if (cacheDirectory !== undefined) {
    mkdirSync(cacheDirectory, { recursive: true });
  }
  const cachedByLevel = new Map(
    difficultyLevels.map(({ id }) => [id, readCache(cacheDirectory, id)]),
  );
  const startedAt = performance.now();

  function selectFromCache(): Map<FleetPuzzleDifficulty, LevelSelection> {
    return selectProblems(
      new Map(
        [...cachedByLevel].map(([id, cached]) => [
          id,
          toCandidateGroups(id, cached),
        ]),
      ),
      perLevel,
    );
  }

  /** 問題が足りない組の、次に調べる候補。足りている組は、余分に調べない。 */
  function listNextBatches(): Batch[] {
    const selections = selectFromCache();
    return difficultyLevels.flatMap(({ id }) => {
      const groups = toCandidateGroups(id, cachedByLevel.get(id)!);
      const { chosen, duplicateCount } = selections.get(id)!;
      if (chosen.length >= perLevel) {
        return [];
      }
      return groups.flatMap(function listGroupBatches(group, groupPosition) {
        const hitCount = group.filter((candidate) =>
          isHit(id, candidate),
        ).length;
        const missingCount =
          Math.ceil((perLevel - groupPosition) / groups.length) +
          duplicateCount -
          hitCount;
        if (missingCount <= 0) {
          return [];
        }
        const neededCount =
          (missingCount * Math.max(group.length, 1)) / Math.max(hitCount, 1);
        const batchCount = Math.min(Math.ceil(neededCount / block), jobs * 2);
        return Array.from({ length: batchCount }, (_, offset) => ({
          difficulty: id,
          groupPosition,
          startOrder: group.length + offset * block,
          count: block,
        }));
      });
    });
  }

  for (
    let queue = listNextBatches();
    queue.length > 0;
    queue = listNextBatches()
  ) {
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
          const cached = cachedByLevel.get(batch.difficulty)!;
          const candidates = await runBatch(batch);
          for (const candidate of candidates) {
            cached.set(candidate.index, candidate);
          }
          if (cacheDirectory !== undefined) {
            appendFileSync(
              `${cacheDirectory}/level-${batch.difficulty}.jsonl`,
              `${candidates.map((candidate) => JSON.stringify(candidate)).join("\n")}\n`,
            );
          }
        }
      }),
    );
    console.log(
      `${((performance.now() - startedAt) / 1000).toFixed(0)}秒: ${[
        ...selectFromCache(),
      ]
        .map(([id, { chosen }]) => `L${id} ${chosen.length}/${perLevel}`)
        .join("、")}`,
    );
  }

  const selections = selectFromCache();
  const levels = Object.fromEntries(
    [...selections].map(([id, { chosen }]) => [
      id,
      chosen.map(function createEntry({ index, board: encodedBoard }) {
        const board = parseFleetPuzzleBoard(encodedBoard);
        const analysis = analyzeFleetPuzzleDifficulty({ board });
        if (analysis.status !== "analyzed") {
          throw new Error(`${encodedBoard}: ${analysis.status}`);
        }
        return toFleetPuzzlePoolEntry(
          createIdentity(id, index),
          board,
          createFleetPuzzleSolveWorkload(analysis),
        );
      }),
    ]),
  ) as unknown as FleetPuzzleProblemPool["levels"];
  writeFileSync(
    outputPath,
    formatPoolJson({
      generatorVersion: FLEET_PUZZLE_GENERATOR_VERSION,
      levels,
    }),
  );
  printGenerationReport(selections);
}

/** 1問を1行にして、差分を読みやすくする。 */
function formatPoolJson(pool: FleetPuzzleProblemPool): string {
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

type VerifiedProblem = {
  difficulty: FleetPuzzleDifficulty;
  entry: FleetPuzzleProblemPoolEntry;
  board: FleetPuzzleBoard;
  analysis: Extract<FleetPuzzleDifficultyAnalysis, { status: "analyzed" }>;
  features: ProblemFeatures;
  ships: readonly number[];
};

function toFeatures({
  scale,
  reading,
}: VerifiedProblem["analysis"]): ProblemFeatures {
  return {
    ...scale,
    shapeCount: reading.shapeCount,
    continuationCount: reading.continuationCount,
    placementCount: reading.placementCount,
    lineFillingCount: reading.lineFillingCount,
    oneStepCount: reading.oneStepCount,
    oneStepFleetCount: reading.oneStepFleetCount,
    lookaheadCount: reading.lookaheadCount,
    deepLookaheadCount: reading.deepLookaheadCount,
    fleetReadingTotal: reading.fleetReadingTotal,
    stallTotal: reading.stallTotal,
    entryRatio: reading.entryRatio,
    narrowestTrialRatio: reading.narrowestTrialRatio ?? Number.NaN,
  };
}

/** 1問を、候補番号からの作り直し・答えの数え上げ・プレイ側のクリア判定・分類し直しで確かめる。 */
function verifyProblem(
  difficulty: FleetPuzzleDifficulty,
  entry: FleetPuzzleProblemPoolEntry,
  fail: (message: string) => void,
): VerifiedProblem | null {
  const [candidateNumber, encodedBoard] = entry;
  const identity = toFleetPuzzlePoolIdentity(entry);
  const expected = createIdentity(
    difficulty,
    candidateNumber - Number(difficulty) * candidatesPerLevel,
  );
  if (
    JSON.stringify(expected.conditions) !== JSON.stringify(identity.conditions)
  ) {
    fail(`${candidateNumber}: 候補番号と生成条件が合わない`);
  }
  const regenerated = generateFleetPuzzleProblem(identity);
  if (formatFleetPuzzleBoard(regenerated.problem.board) !== encodedBoard) {
    fail(`${candidateNumber}: identity から同じ盤面が作れない`);
  }

  const board = parseFleetPuzzleBoard(encodedBoard);
  const { solutions, exceededNodeLimit } = countFleetPuzzleSolutions(
    createFleetPuzzleReadingBoard(board),
  );
  const [solution] = solutions;
  if (solution === undefined || solutions.length !== 1 || exceededNodeLimit) {
    fail(`${candidateNumber}: 答えが1つに決まらない`);
    return null;
  }
  const ships = listCells(solution);
  const shipSet = new Set(ships);
  const marks = board.givens.map((_, cellIndex) =>
    shipSet.has(cellIndex) ? "ship" : "water",
  );
  const contradictsGiven = board.givens.some(
    (given, cellIndex) =>
      given !== null && (given === "water") === shipSet.has(cellIndex),
  );
  if (contradictsGiven || !isFleetPuzzleSolved(board, marks)) {
    fail(`${candidateNumber}: 答えがプレイ側のクリア判定を通らない`);
  }

  const analysis = analyzeFleetPuzzleDifficulty({ board });
  if (
    analysis.status !== "analyzed" ||
    describeOutcome(analysis) !== `level-${difficulty}`
  ) {
    fail(`${candidateNumber}: 分類し直すと ${describeOutcome(analysis)}`);
    return null;
  }
  if (
    JSON.stringify(createFleetPuzzleSolveWorkload(analysis)) !==
    JSON.stringify(toFleetPuzzlePooledProblem(entry).workload)
  ) {
    fail(`${candidateNumber}: 作業の量が分析し直した値と合わない`);
  }
  return {
    difficulty,
    entry,
    board,
    analysis,
    features: toFeatures(analysis),
    ships,
  };
}

/** 大きさと船の一覧の組が順番に並び、組の中が候補番号の順か。 */
function verifyOrder(
  difficulty: FleetPuzzleDifficulty,
  fail: (message: string) => void,
): void {
  const groupKeys = listFleetPuzzleFleetGroups(difficulty).map(toFleetGroupKey);
  const lastNumberByGroup = new Map<string, number>();
  for (const [position, entry] of listFleetPuzzlePoolEntries(
    difficulty,
  ).entries()) {
    const groupKey = toFleetGroupKey(
      toFleetPuzzlePoolIdentity(entry).conditions,
    );
    if (groupKey !== groupKeys[position % groupKeys.length]) {
      fail(`${entry[0]}: 大きさと船の一覧の組が順番に並んでいない`);
    }
    if (entry[0] <= (lastNumberByGroup.get(groupKey) ?? 0)) {
      fail(`${entry[0]}: 組の中が候補番号の順に並んでいない`);
    }
    lastNumberByGroup.set(groupKey, entry[0]);
  }
}

/** 全部の組を1マスずつ比べて、近い問題を数え直す。採るときの除き方のコードは使わない。 */
function verifySimilarity(
  problems: readonly VerifiedProblem[],
  fail: (message: string) => void,
): void {
  console.log(
    `\n## 似た問題（E3。同じ大きさの全部の組。回転・反転でそろえて比べる）`,
  );
  for (const [size, sameSize] of Map.groupBy(
    problems,
    ({ board }) => board.size,
  )) {
    const transforms = listSymmetryTransforms(size);
    const layouts = sameSize.map(({ ships }) => {
      const cells = new Uint8Array(size * size);
      for (const cellIndex of ships) {
        cells[cellIndex] = 1;
      }
      return cells;
    });
    const orientations = layouts.map((cells) =>
      transforms.map((transform) =>
        Uint8Array.from(cells, (_, cellIndex) => {
          const [row, column] = transform(
            Math.floor(cellIndex / size),
            cellIndex % size,
          );
          return cells[row * size + column]!;
        }),
      ),
    );
    let closestDifference = Number.POSITIVE_INFINITY;
    let sameClueCount = 0;
    const closePairs: string[] = [];
    for (let left = 0; left < sameSize.length; left += 1) {
      for (let right = left + 1; right < sameSize.length; right += 1) {
        const difference = Math.min(
          ...orientations[left]!.map((orientation) =>
            orientation.reduce(
              (count, cell, cellIndex) =>
                count + (cell === layouts[right]![cellIndex] ? 0 : 1),
              0,
            ),
          ),
        );
        closestDifference = Math.min(closestDifference, difference);
        const [leftProblem, rightProblem] = [sameSize[left]!, sameSize[right]!];
        if (difference <= closeLayoutDifference) {
          fail(
            `${leftProblem.entry[0]} と ${rightProblem.entry[0]}: 船の配置が近い`,
          );
        }
        if (difference <= closeLayoutDifference * 2) {
          closePairs.push(
            `L${leftProblem.difficulty}・L${rightProblem.difficulty}`,
          );
        }
        if (
          createClueKey(leftProblem.board) === createClueKey(rightProblem.board)
        ) {
          sameClueCount += 1;
          fail(
            `${leftProblem.entry[0]} と ${rightProblem.entry[0]}: 船の一覧と外の数字が同じ`,
          );
        }
      }
    }
    console.log(
      `${size}×${size}: ${sameSize.length}問。いちばん近い組の違い ${closestDifference}マス、一覧と数字が同じ組 ${sameClueCount}、違いが${closeLayoutDifference * 2}マス以下の組 ${closePairs.length}${closePairs.length > 0 ? `（${countBy(closePairs, (pair) => pair)}）` : ""}`,
    );
  }
}

function groupFeatures(
  problems: readonly VerifiedProblem[],
  labelOf: (problem: VerifiedProblem) => string,
): Map<string, ProblemFeatures[]> {
  return new Map(
    [...Map.groupBy(problems, labelOf)].map(([label, group]) => [
      label,
      group.map(({ features }) => features),
    ]),
  );
}

function printCorrelations(problems: readonly VerifiedProblem[]): void {
  console.log("\n## 順位相関（A5・B4）");
  console.log(
    `規模とレベル: ${describeRankCorrelation(
      problems.map(({ features }) => features.size),
      problems.map(({ difficulty }) => Number(difficulty)),
    )}`,
  );
  const pairs = [
    ["lookaheadCount", "shipCellCount"],
    ["fleetReadingTotal", "shipCellCount"],
    ["lookaheadCount", "fleetReadingTotal"],
    ["lookaheadCount", "deepLookaheadCount"],
    ["lookaheadCount", "entryRatio"],
    ["placementCount", "entryRatio"],
  ] as const;
  for (const [level, features] of groupFeatures(
    problems,
    ({ difficulty }) => `L${difficulty}`,
  )) {
    const described = pairs.map(
      ([left, right]) =>
        `${featureLabels[left]}×${featureLabels[right]} ${describeRankCorrelation(
          features.map((feature) => feature[left]),
          features.map((feature) => feature[right]),
        )}`,
    );
    console.log(`${level}: ${described.join("、")}`);
  }
}

function printTierOccurrence(problems: readonly VerifiedProblem[]): void {
  const keys = [
    "shapeCount",
    "continuationCount",
    "placementCount",
    "lineFillingCount",
    "oneStepCount",
    "oneStepFleetCount",
    "deepLookaheadCount",
  ] as const;
  console.log("\n## 要る読みが現れる問題の割合（終盤を除く。B5）");
  console.log(`| L | ${keys.map((key) => featureLabels[key]).join(" | ")} |`);
  console.log(`|---|${keys.map(() => "---").join("|")}|`);
  for (const [level, features] of groupFeatures(
    problems,
    ({ difficulty }) => difficulty,
  )) {
    const shares = keys.map((key) =>
      (
        features.filter((feature) => feature[key] > 0).length / features.length
      ).toFixed(2),
    );
    console.log(`| ${level} | ${shares.join(" | ")} |`);
  }
}

function printReadingFlows(problems: readonly VerifiedProblem[]): void {
  console.log("\n## 読みの流れの種類（続く同じ読みは1つにまとめる。E3）");
  for (const [level, group] of Map.groupBy(
    problems,
    ({ difficulty }) => difficulty,
  )) {
    const flows = new Map<string, number>();
    for (const { board } of group) {
      const { stalls } = traceFleetPuzzleHumanSolve(
        createFleetPuzzleReadingBoard(board),
      );
      const flow = stalls
        .map(({ tier }) => tier)
        .filter((tier, index, tiers) => tier !== tiers[index - 1])
        .join(">");
      flows.set(flow, (flows.get(flow) ?? 0) + 1);
    }
    const [mostCommon] = [...flows].sort(([, left], [, right]) => right - left);
    console.log(
      `L${level}: ${flows.size} 通り、いちばん多い ${mostCommon?.[0]} ${mostCommon?.[1]} 問`,
    );
  }
}

const transposedGiven = {
  left: "top",
  top: "left",
  right: "bottom",
  bottom: "right",
  middle: "middle",
  single: "single",
  water: "water",
} as const satisfies Record<FleetPuzzleGiven, FleetPuzzleGiven>;

const mirroredGiven = {
  ...transposedGiven,
  left: "right",
  right: "left",
  top: "top",
  bottom: "bottom",
} as const satisfies Record<FleetPuzzleGiven, FleetPuzzleGiven>;

function transposeBoard(board: FleetPuzzleBoard): FleetPuzzleBoard {
  const { size, givens } = board;
  return {
    ...board,
    rowClues: board.columnClues,
    columnClues: board.rowClues,
    givens: givens.map((_, cellIndex) => {
      const given =
        givens[(cellIndex % size) * size + Math.floor(cellIndex / size)];
      return given ? transposedGiven[given] : null;
    }),
  };
}

function mirrorBoard(board: FleetPuzzleBoard): FleetPuzzleBoard {
  const { size, givens } = board;
  return {
    ...board,
    columnClues: board.columnClues.toReversed(),
    givens: givens.map((_, cellIndex) => {
      const column = cellIndex % size;
      const given = givens[cellIndex - column + size - 1 - column];
      return given ? mirroredGiven[given] : null;
    }),
  };
}

function printVariants(problems: readonly VerifiedProblem[]): void {
  const variants: [
    string,
    (problem: VerifiedProblem) => FleetPuzzleDifficultyAnalysis,
  ][] = [
    [
      "転置",
      ({ board }) =>
        analyzeFleetPuzzleDifficulty({ board: transposeBoard(board) }),
    ],
    [
      "90度回転",
      ({ board }) =>
        analyzeFleetPuzzleDifficulty({
          board: mirrorBoard(transposeBoard(board)),
        }),
    ],
    [
      "1マスずつ当てる",
      ({ board, entry, analysis }) => {
        const trace = traceFleetPuzzleHumanSolve(
          createFleetPuzzleReadingBoard(board),
          {
            decideOneAtATime: createProblemSeededRandom(
              `fleet-puzzle-one-at-a-time:${entry[0]}`,
            ),
          },
        );
        return {
          ...analysis,
          reading: {
            ...analysis.reading,
            ...summarizeFleetPuzzleStalls(trace.stalls),
          },
        };
      },
    ],
    ...[4, 8, 10].map((endgameCellCount): (typeof variants)[number] => [
      `終盤の線 ${endgameCellCount}`,
      ({ board, analysis }) => {
        const trace = traceFleetPuzzleHumanSolve(
          createFleetPuzzleReadingBoard(board),
        );
        return {
          ...analysis,
          reading: {
            ...analysis.reading,
            ...summarizeFleetPuzzleStalls(trace.stalls, endgameCellCount),
          },
        };
      },
    ]),
    ...[45, 300].map((jointComparisonLimit): (typeof variants)[number] => [
      `長さの違う船をまとめて置く組の上限 ${jointComparisonLimit}`,
      ({ board, analysis }) => {
        const trace = traceFleetPuzzleHumanSolve(
          createFleetPuzzleReadingBoard(board),
          { jointComparisonLimit },
        );
        return trace.status === "solved"
          ? {
              ...analysis,
              reading: {
                ...analysis.reading,
                ...summarizeFleetPuzzleStalls(trace.stalls),
              },
            }
          : { status: "unsupported" };
      },
    ]),
  ];
  console.log("\n## 数え方と向きを変えて分類し直す（A3）");
  for (const [label, reanalyze] of variants) {
    const moves = problems.flatMap((problem) => {
      const outcome = describeOutcome(reanalyze(problem));
      return outcome === `level-${problem.difficulty}`
        ? []
        : [`level-${problem.difficulty}→${outcome}`];
    });
    console.log(
      `${label}: レベルが変わる ${moves.length}/${problems.length}（${countBy(moves, (move) => move) || "なし"}）`,
    );
  }
}

const naivePlayStyles = {
  "知らせあり・数字だけ": { seesViolations: true, readsFleet: false },
  "知らせなし・数字だけ": { seesViolations: false, readsFleet: false },
  "知らせあり・一覧も読む": { seesViolations: true, readsFleet: true },
} as const;

function printNaivePlays(
  problems: readonly VerifiedProblem[],
  problemsPerLevel: number,
): void {
  const tries = 3;
  const undoLimit = 2_000;
  console.log(
    `\n## 素朴な解き方（D1。各レベルの先頭から ${problemsPerLevel} 問 × ${tries} 回。戻す数の上限 ${undoLimit}）`,
  );
  console.log(
    "| L | 解き方 | 1回も戻さず解けた | 10回以内の戻しで解けた | 戻した回数 |",
  );
  console.log("|---|---|---|---|---|");
  for (const [level, group] of Map.groupBy(
    problems,
    ({ difficulty }) => difficulty,
  )) {
    for (const [label, style] of Object.entries(naivePlayStyles)) {
      const results = group
        .slice(0, problemsPerLevel)
        .flatMap(({ board, entry }) =>
          Array.from({ length: tries }, (_, attempt) =>
            playFleetPuzzleByGuessing(
              createFleetPuzzleReadingBoard(board),
              style,
              createProblemSeededRandom(
                `fleet-puzzle-naive:${entry[0]}:${attempt}`,
              ),
              undoLimit,
            ),
          ),
        );
      function shareWithin(limit: number): string {
        const solvedCount = results.filter(
          ({ solved, undoCount }) => solved && undoCount <= limit,
        ).length;
        return (solvedCount / results.length).toFixed(2);
      }
      console.log(
        `| ${level} | ${label} | ${shareWithin(0)} | ${shareWithin(10)} | ${describeDistribution(results.map(({ undoCount }) => undoCount))} |`,
      );
    }
  }
}

function verifyPool(): void {
  const startedAt = performance.now();
  const failures: string[] = [];
  function fail(message: string): void {
    failures.push(message);
  }

  const problems = difficultyLevels.flatMap(({ id }) =>
    listFleetPuzzlePoolEntries(id).flatMap(
      (entry) => verifyProblem(id, entry, fail) ?? [],
    ),
  );
  for (const { id } of difficultyLevels) {
    verifyOrder(id, fail);
    const entries = listFleetPuzzlePoolEntries(id);
    console.log(
      `L${id}: ${entries.length}問。組 ${countBy(entries, (entry) => toFleetGroupKey(toFleetPuzzlePoolIdentity(entry).conditions))}。見せるマスの選び方 ${countBy(entries, (entry) => toFleetPuzzlePoolIdentity(entry).conditions.revealPolicy)}`,
    );
  }

  console.log("\n## 問題の特徴（10/50/90 と最小〜最大。B1・B3・C1・C3）");
  printFeatureTable(
    groupFeatures(problems, ({ difficulty }) => `L${difficulty}`),
  );
  console.log("\n## 大きさごと（B2・C2）");
  printFeatureTable(
    groupFeatures(
      problems,
      ({ difficulty, board }) => `L${difficulty} ${board.size}×${board.size}`,
    ),
  );
  console.log("\n## 船の一覧ごと（C2）");
  printFeatureTable(
    groupFeatures(
      problems,
      ({ difficulty, board }) =>
        `L${difficulty} ${board.size}×${board.size} ${board.fleet.join("")}`,
    ),
  );
  printTierOccurrence(problems);
  printCorrelations(problems);
  printReadingFlows(problems);
  verifySimilarity(problems, fail);
  if (Bun.argv.includes("--variants")) {
    printVariants(problems);
  }
  const naiveCount = readOption("naive");
  if (naiveCount !== undefined) {
    printNaivePlays(problems, Number(naiveCount));
  }

  const json = readFileSync(outputPath);
  console.log(
    `\n問題集: ${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト（E4）`,
  );
  const selectionTimes = difficultyLevels.flatMap(({ id }) =>
    Array.from({ length: 200 }, (_, attempt) => {
      const selectedAt = performance.now();
      selectFleetPuzzleProblemForDifficulty(id, `verify-${attempt}`);
      return performance.now() - selectedAt;
    }),
  );
  console.log(`選んで復元する時間: ${describeDistribution(selectionTimes)} ms`);
  console.log(
    `確かめた時間 ${((performance.now() - startedAt) / 1000).toFixed(1)} 秒`,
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
  runWorker(readOption("worker") ?? "");
} else if (Bun.argv.includes("--verify")) {
  verifyPool();
} else {
  await generatePool();
}
