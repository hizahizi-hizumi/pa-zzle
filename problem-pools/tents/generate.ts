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
  assessTentsDifficulty,
  canMatchTentsLevel,
  getTentsGenerationConditions,
  type TentsDifficulty,
} from "@/games/tents/difficulty";
import {
  analyzeTentsDifficulty,
  createTentsSolveWorkload,
  type TentsDifficultyAnalysis,
} from "@/games/tents/problem/difficulty-analysis";
import {
  type CellSet,
  countCells,
  toCellSet,
} from "@/games/tents/problem/generation/cell-set";
import { countTentsSolutions } from "@/games/tents/problem/generation/exact-solver";
import {
  type TentsReading,
  tentsReadings,
  traceTentsHumanSolve,
} from "@/games/tents/problem/generation/human-solver";
import {
  playTentsNaively,
  tentsNaivePolicies,
} from "@/games/tents/problem/generation/naive-solver";
import { hasUniqueTentsPairing } from "@/games/tents/problem/generation/pairing";
import {
  createTentsReadingBoard,
  toTentCells,
} from "@/games/tents/problem/generation/reading-board";
import { generateTentsProblem } from "@/games/tents/problem/generator";
import {
  TENTS_GENERATOR_VERSION,
  type TentsProblemIdentity,
} from "@/games/tents/problem/problem";
import {
  decodeTentsLayout,
  encodeTentsLayout,
  listTentsPoolEntries,
  type TentsProblemPool,
  type TentsProblemPoolEntry,
  toTentsPoolEntry,
  toTentsPooledProblem,
  toTentsPoolIdentity,
} from "@/games/tents/problem/problem-pool";
import { selectTentsProblemForDifficulty } from "@/games/tents/problem-selection";
import {
  countTentsByLine,
  type TentsBoard,
  type TentsSolvedLayout,
} from "@/games/tents/puzzle/board";
import { isTentsSolved } from "@/games/tents/puzzle/rules";

const defaultPerLevel = 500;
/** レベルごとに調べる候補の上限。時間で打ち切ると、機械の速さで問題集が変わるので、候補の数で止める。 */
const candidatesPerLevel = 10_000_000;
/** 木の置き方がこのマス数以下しか違わない問題は、同じ問題に見えるので並べない。木を1本動かすと2マス違う。 */
const closeLayoutDifference = 2;

const usage = `Usage: bun run --cwd problem-pools generate tents [options]

レベルごとに、生成条件（getTentsGenerationConditions）を候補番号の順に巡回して候補を作り、分析・分類する。レベル 1 から順に、
候補番号の順で、そのレベルに分類された候補を採る。ただし、木の置き方が、問題集の同じ一辺のどの問題とも、回転・反転の
どれかで重ねて${closeLayoutDifference}マス以下しか違わない候補は除く。レベルごとに調べる候補は ${candidatesPerLevel.toLocaleString("en")} 個まで。

Options:
  --per-level <n>    レベルごとの問題数 (default: ${defaultPerLevel})
  --jobs <n>         並列ワーカー数 (default: 4)
  --block <n>        1つのワーカーに渡す候補数 (default: 10000)
  --cache-dir <d>    調べた結果をレベルごとに <d> へ追記し、あれば読んで続きから作る
  --deadline <s>     この秒数を過ぎたら新しい候補を流さず、調べた分を残して終える（終わっていなければ終了コード 3）
  --verify           生成せず、同梱の問題集の全問を identity から作り直して同じ盤面かを確かめ、盤面だけから答えの数・組・レベル・
                     作業の量を確かめ直し、似た問題・分布・代表の問題・JSON の大きさ・選択時間を出す
  --naive <n>        --verify と一緒に使う。各レベル n 問に素朴な解き方を3回ずつ当てる（検査 D1）`;

const outputPath = new URL(
  "../../frontend/src/games/tents/problem/problem-pool.json",
  import.meta.url,
);

/** そのレベルに分類された候補。 */
type Hit = { index: number; entry: TentsProblemPoolEntry };

/** 1つのワーカーが調べた、候補番号の続く範囲。 */
type ScannedBlock = {
  start: number;
  count: number;
  unplaceableCount: number;
  milliseconds: number;
  hits: readonly Hit[];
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
  difficulty: TentsDifficulty,
  index: number,
): TentsProblemIdentity {
  return {
    generatorVersion: TENTS_GENERATOR_VERSION,
    seed: String(Number(difficulty) * candidatesPerLevel + index),
    conditions: getTentsGenerationConditions(difficulty, index),
  };
}

function describeLevel(analysis: TentsDifficultyAnalysis): string {
  const assessment = assessTentsDifficulty(analysis);
  switch (assessment.status) {
    case "classified":
      return assessment.difficulty;
    case "out-of-range":
      return assessment.reason;
    default:
      return assessment.status;
  }
}

function scanBlock(
  difficulty: TentsDifficulty,
  start: number,
  count: number,
): ScannedBlock {
  const startedAt = performance.now();
  const hits: Hit[] = [];
  let unplaceableCount = 0;
  for (let index = start; index < start + count; index += 1) {
    const result = generateTentsProblem(createIdentity(difficulty, index));
    if (result.status === "rejected") {
      unplaceableCount += 1;
      continue;
    }
    const { problem, solution, identity } = result;
    if (
      !canMatchTentsLevel(
        createTentsReadingBoard(problem.board),
        solution,
        difficulty,
      )
    ) {
      continue;
    }
    const analysis = analyzeTentsDifficulty(problem);
    if (
      analysis.status === "analyzed" &&
      describeLevel(analysis) === difficulty
    ) {
      hits.push({
        index,
        entry: toTentsPoolEntry(
          identity,
          { board: problem.board, solution },
          createTentsSolveWorkload(analysis),
        ),
      });
    }
  }
  return {
    start,
    count,
    unplaceableCount,
    milliseconds: performance.now() - startedAt,
    hits,
  };
}

function runWorker([difficulty, start, count]: readonly string[]): void {
  console.log(
    JSON.stringify(
      scanBlock(difficulty as TentsDifficulty, Number(start), Number(count)),
    ),
  );
}

type Batch = { difficulty: TentsDifficulty; start: number; count: number };

async function runBatch({
  difficulty,
  start,
  count,
}: Batch): Promise<ScannedBlock> {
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
  return JSON.parse(output) as ScannedBlock;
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

function transformCells(
  size: number,
  cellIndices: readonly number[],
  transform: CellTransform,
): number[] {
  return cellIndices.map((cellIndex) => {
    const [row, column] = transform(
      Math.floor(cellIndex / size),
      cellIndex % size,
    );
    return row * size + column;
  });
}

function listTreeIndices({ squares }: TentsBoard): number[] {
  return squares.flatMap((square, cellIndex) =>
    square === "tree" ? [cellIndex] : [],
  );
}

/** 木の置き方。`orientations` は、回転・反転した8通り。 */
type TreeLayout = { trees: CellSet; orientations: readonly CellSet[] };

function createTreeLayout(entry: TentsProblemPoolEntry): TreeLayout {
  const [, size, , encodedLayout] = entry;
  const treeIndices = listTreeIndices(
    decodeTentsLayout(size, encodedLayout).board,
  );
  return {
    trees: toCellSet(treeIndices),
    orientations: listSymmetryTransforms(size).map((transform) =>
      toCellSet(transformCells(size, treeIndices, transform)),
    ),
  };
}

/** 片方だけに木があるマスの数の、回転・反転の8通りでの最小。 */
function countLayoutDifference(left: TreeLayout, right: TreeLayout): number {
  return Math.min(
    ...left.orientations.map((trees) => countCells(trees ^ right.trees)),
  );
}

type LevelSelection = {
  chosen: Hit[];
  scannedCount: number;
  closeCount: number;
};

function selectProblems(
  hitsByLevel: ReadonlyMap<TentsDifficulty, readonly Hit[]>,
  perLevel: number,
): Map<TentsDifficulty, LevelSelection> {
  const takenBySize = new Map<number, TreeLayout[]>();
  const selections = new Map<TentsDifficulty, LevelSelection>();
  for (const { id } of difficultyLevels) {
    const chosen: Hit[] = [];
    let closeCount = 0;
    for (const hit of hitsByLevel.get(id) ?? []) {
      if (chosen.length >= perLevel) {
        break;
      }
      const size = hit.entry[1];
      const layout = createTreeLayout(hit.entry);
      const taken = takenBySize.get(size) ?? [];
      if (
        taken.some(
          (other) =>
            countLayoutDifference(other, layout) <= closeLayoutDifference,
        )
      ) {
        closeCount += 1;
        continue;
      }
      takenBySize.set(size, [...taken, layout]);
      chosen.push(hit);
    }
    selections.set(id, {
      chosen,
      scannedCount: (chosen.at(-1)?.index ?? -1) + 1,
      closeCount,
    });
  }
  return selections;
}

function getCachePath(directory: string, difficulty: TentsDifficulty): string {
  return `${directory}/level-${difficulty}.jsonl`;
}

/** 並列で調べた順に追記するので、候補番号が 0 から途切れずに続く所までを使う。 */
function listContiguousBlocks(blocks: readonly ScannedBlock[]): ScannedBlock[] {
  const blockByStart = new Map(blocks.map((block) => [block.start, block]));
  const contiguous: ScannedBlock[] = [];
  for (
    let block = blockByStart.get(0);
    block;
    block = blockByStart.get(block.start + block.count)
  ) {
    contiguous.push(block);
  }
  return contiguous;
}

function readCache(
  directory: string | undefined,
  difficulty: TentsDifficulty,
): ScannedBlock[] {
  if (directory === undefined) {
    return [];
  }
  const path = getCachePath(directory, difficulty);
  return existsSync(path)
    ? readFileSync(path, "utf8")
        .split("\n")
        .filter((line) => line.length > 0)
        .map((line) => JSON.parse(line) as ScannedBlock)
    : [];
}

function countScanned(blocks: readonly ScannedBlock[]): number {
  return blocks.reduce((sum, { count }) => sum + count, 0);
}

function listBatches(
  difficulty: TentsDifficulty,
  blocks: readonly ScannedBlock[],
  neededCount: number,
  { block, jobs }: { block: number; jobs: number },
): Batch[] {
  const scannedCount = countScanned(blocks);
  const hitCount = blocks.reduce((sum, { hits }) => sum + hits.length, 0);
  const candidatesPerHit =
    Math.max(scannedCount, block) / Math.max(hitCount, 1);
  const blockCount = Math.min(
    jobs * 8,
    Math.max(1, Math.ceil((neededCount * candidatesPerHit * 1.1) / block)),
  );
  return Array.from({ length: blockCount }, (_, order) => ({
    difficulty,
    start: scannedCount + order * block,
    count: block,
  })).filter(({ start }) => start + block <= candidatesPerLevel);
}

async function generatePool(): Promise<void> {
  const perLevel = readPositiveInteger("per-level", defaultPerLevel);
  const jobs = readPositiveInteger("jobs", 4);
  const block = readPositiveInteger("block", 10_000);
  const deadline =
    performance.now() +
    Number(readOption("deadline") ?? Number.POSITIVE_INFINITY) * 1000;
  const cacheDirectory = readOption("cache-dir");
  if (cacheDirectory !== undefined) {
    mkdirSync(cacheDirectory, { recursive: true });
  }
  const blocksByLevel = new Map<TentsDifficulty, ScannedBlock[]>(
    difficultyLevels.map(({ id }) => [
      id,
      listContiguousBlocks(readCache(cacheDirectory, id)),
    ]),
  );
  const startedAt = performance.now();

  function select(): Map<TentsDifficulty, LevelSelection> {
    return selectProblems(
      new Map(
        [...blocksByLevel].map(([id, blocks]) => [
          id,
          blocks.flatMap(({ hits }) => hits),
        ]),
      ),
      perLevel,
    );
  }

  let selections = select();
  while (true) {
    const batches = difficultyLevels.flatMap(({ id }) => {
      const neededCount = perLevel - (selections.get(id)?.chosen.length ?? 0);
      return neededCount > 0
        ? listBatches(id, blocksByLevel.get(id) ?? [], neededCount, {
            block,
            jobs,
          })
        : [];
    });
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
          const scanned = await runBatch(batch);
          blocksByLevel.get(batch.difficulty)?.push(scanned);
          if (cacheDirectory !== undefined) {
            appendFileSync(
              getCachePath(cacheDirectory, batch.difficulty),
              `${JSON.stringify(scanned)}\n`,
            );
          }
          if (performance.now() > deadline) {
            queue.length = 0;
          }
        }
      }),
    );
    for (const [id, blocks] of blocksByLevel) {
      blocksByLevel.set(id, listContiguousBlocks(blocks));
    }
    selections = select();
    const progress = difficultyLevels
      .map(
        ({ id }) => `L${id} ${selections.get(id)?.chosen.length}/${perLevel}`,
      )
      .join("、");
    console.log(
      `${((performance.now() - startedAt) / 1000).toFixed(0)}秒: ${progress}`,
    );
  }

  const shortLevel = [...selections].find(
    ([, { chosen }]) => chosen.length < perLevel,
  );
  if (shortLevel) {
    throw new Error(
      `L${shortLevel[0]} は候補の上限までで ${shortLevel[1].chosen.length} 問しか採れない`,
    );
  }
  writeFileSync(
    outputPath,
    formatPoolJson({
      generatorVersion: TENTS_GENERATOR_VERSION,
      levels: Object.fromEntries(
        [...selections].map(([id, { chosen }]) => [
          id,
          chosen.map(({ entry }) => entry),
        ]),
      ) as unknown as TentsProblemPool["levels"],
    }),
  );
  printGenerationReport(blocksByLevel, selections);
}

/** 1問を1行にして、差分を読みやすくする。 */
function formatPoolJson({
  generatorVersion,
  levels,
}: TentsProblemPool): string {
  const levelBlocks = difficultyLevels.map(
    ({ id }) =>
      `    "${id}": [\n${levels[id]
        .map((entry) => `      ${JSON.stringify(entry)}`)
        .join(",\n")}\n    ]`,
  );
  return `{\n  "generatorVersion": ${JSON.stringify(generatorVersion)},\n  "levels": {\n${levelBlocks.join(",\n")}\n  }\n}\n`;
}

function printGenerationReport(
  blocksByLevel: ReadonlyMap<TentsDifficulty, readonly ScannedBlock[]>,
  selections: ReadonlyMap<TentsDifficulty, LevelSelection>,
): void {
  console.log("\n## 収率（候補番号の順に、採り終えた位置まで。E1）");
  console.log(
    "| L | 採った | 見た候補 | 候補/問 | 似ていて除いた | 置けなかった割合 | 1候補 平均 ms | CPU 秒 |",
  );
  console.log("|---|---|---|---|---|---|---|---|");
  for (const [id, { chosen, scannedCount, closeCount }] of selections) {
    const blocks = blocksByLevel.get(id) ?? [];
    const totalCount = countScanned(blocks);
    const milliseconds =
      blocks.reduce((sum, block) => sum + block.milliseconds, 0) / totalCount;
    const unplaceableCount = blocks.reduce(
      (sum, block) => sum + block.unplaceableCount,
      0,
    );
    console.log(
      `| ${id} | ${chosen.length} | ${scannedCount} | ${formatNumber(scannedCount / chosen.length)} | ${closeCount} | ${formatNumber(unplaceableCount / totalCount)} | ${milliseconds.toFixed(3)} | ${((scannedCount * milliseconds) / 1000).toFixed(0)} |`,
    );
  }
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
  const sorted = [...values].sort((left, right) => left - right);
  return `${[0.1, 0.5, 0.9].map((ratio) => formatNumber(quantile(sorted, ratio))).join("/")} (${formatNumber(quantile(sorted, 0))}〜${formatNumber(quantile(sorted, 1))})`;
}

function countBy<T>(values: readonly T[], keyOf: (value: T) => string): string {
  const counts = new Map<string, number>();
  for (const value of values) {
    const key = keyOf(value);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts]
    .sort(([left], [right]) =>
      left.localeCompare(right, undefined, { numeric: true }),
    )
    .map(([key, count]) => `${key} ${count}`)
    .join("、");
}

/** 順位相関。同じ値には順位の平均を付ける。片方の値が全部同じなら `null`。 */
function measureRankCorrelation(
  left: readonly number[],
  right: readonly number[],
): number | null {
  function rank(values: readonly number[]): number[] {
    return values.map((value) => {
      const smallerCount = values.filter((other) => other < value).length;
      const sameCount = values.filter((other) => other === value).length;
      return smallerCount + (sameCount - 1) / 2;
    });
  }
  function center(values: readonly number[]): number[] {
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    return values.map((value) => value - mean);
  }
  function multiply(a: readonly number[], b: readonly number[]): number {
    return a.reduce((sum, value, index) => sum + value * (b[index] ?? 0), 0);
  }
  const leftRanks = center(rank(left));
  const rightRanks = center(rank(right));
  const spread = Math.sqrt(
    multiply(leftRanks, leftRanks) * multiply(rightRanks, rightRanks),
  );
  return spread === 0 ? null : multiply(leftRanks, rightRanks) / spread;
}

/** 全問を盤面だけから分析し直した結果。`stalls` は、使った読みと、そのときの未定のマスの数。 */
type VerifiedProblem = {
  difficulty: TentsDifficulty;
  entry: TentsProblemPoolEntry;
  layout: TentsSolvedLayout;
  features: Record<keyof typeof featureLabels, number>;
  stalls: readonly { reading: TentsReading; undecidedCellCount: number }[];
};

const featureLabels = {
  size: "一辺",
  treeCount: "木",
  stallCount: "手詰まり",
  pairingStallCount: "組",
  combiningStallCount: "数字と組",
  matchedTentCount: "1回に合わせるテント",
  entryRatio: "入口",
  narrowestStallRatio: "狭さ",
  basicRoundCount: "基本の読みの回数",
  treesideCellCount: "木の隣のマス",
} as const;

type FeatureKey = keyof typeof featureLabels;

function verifyEntry(
  difficulty: TentsDifficulty,
  entry: TentsProblemPoolEntry,
  failures: string[],
): VerifiedProblem | null {
  const label = `L${difficulty} ${entry[0]}`;
  const identity = toTentsPoolIdentity(entry);
  const expectedIdentity = createIdentity(
    difficulty,
    entry[0] - Number(difficulty) * candidatesPerLevel,
  );
  if (JSON.stringify(identity) !== JSON.stringify(expectedIdentity)) {
    failures.push(`${label}: 候補番号と生成条件が合わない`);
  }
  const regenerated = generateTentsProblem(identity);
  if (
    regenerated.status !== "generated" ||
    encodeTentsLayout(regenerated.problem.board, regenerated.solution) !==
      entry[3]
  ) {
    failures.push(`${label}: identity から同じ盤面が作れない`);
  }

  const layout = decodeTentsLayout(entry[1], entry[3]);
  const board = createTentsReadingBoard(layout.board);
  if (!isTentsSolved(layout.board, layout.solution)) {
    failures.push(`${label}: 答えがプレイ側の判定を通らない`);
  }
  if (countTentsSolutions(board).solutionCount !== 1) {
    failures.push(`${label}: 読みを使わずに数えると、答えが1つでない`);
  }
  if (!hasUniqueTentsPairing(board, toTentCells(layout.solution))) {
    failures.push(`${label}: 木とテントの組が1通りでない`);
  }

  const analysis = analyzeTentsDifficulty({ board: layout.board });
  if (
    analysis.status !== "analyzed" ||
    describeLevel(analysis) !== difficulty
  ) {
    failures.push(`${label}: 分析し直すと ${describeLevel(analysis)}`);
    return null;
  }
  if (
    JSON.stringify(createTentsSolveWorkload(analysis)) !==
    JSON.stringify(toTentsPooledProblem(entry).workload)
  ) {
    failures.push(`${label}: 作業の量が分析し直した値と合わない`);
  }
  const { scale, reading } = analysis;
  return {
    difficulty,
    entry,
    layout,
    features: {
      size: scale.size,
      treeCount: scale.treeCount,
      stallCount: reading.stallCount,
      pairingStallCount: reading.pairingStallCount,
      combiningStallCount: reading.combiningStallCount,
      matchedTentCount: reading.matchedTentCount,
      entryRatio: reading.entryRatio,
      narrowestStallRatio: reading.narrowestStallRatio,
      basicRoundCount: reading.basicRoundCount,
      treesideCellCount: scale.treesideCellCount,
    },
    stalls: traceTentsHumanSolve(board).stalls,
  };
}

function printFeatureTable(
  groups: readonly (readonly [string, readonly VerifiedProblem[]])[],
): void {
  const keys = Object.keys(featureLabels) as FeatureKey[];
  console.log(
    `| L | 件数 | ${keys.map((key) => featureLabels[key]).join(" | ")} |`,
  );
  console.log(`|---|---|${keys.map(() => "---").join("|")}|`);
  for (const [label, problems] of groups) {
    const cells = keys.map((key) =>
      describeDistribution(problems.map(({ features }) => features[key])),
    );
    console.log(`| ${label} | ${problems.length} | ${cells.join(" | ")} |`);
  }
}

function groupProblems(
  problems: readonly VerifiedProblem[],
  labelOf: (problem: VerifiedProblem) => string,
): (readonly [string, readonly VerifiedProblem[]])[] {
  return Object.entries(
    Object.groupBy(problems, labelOf) as Record<string, VerifiedProblem[]>,
  ).sort(([left], [right]) =>
    left.localeCompare(right, undefined, { numeric: true }),
  );
}

function printReadingTable(problems: readonly VerifiedProblem[]): void {
  console.log("\n## その読みが1回以上要る問題の割合（B5）");
  console.log(`| L | ${tentsReadings.join(" | ")} |`);
  console.log(`|---|${tentsReadings.map(() => "---").join("|")}|`);
  for (const [label, group] of groupProblems(
    problems,
    ({ difficulty }) => `L${difficulty}`,
  )) {
    const shares = tentsReadings.map((reading) =>
      formatNumber(
        group.filter(({ stalls }) =>
          stalls.some((stall) => stall.reading === reading),
        ).length / group.length,
      ),
    );
    console.log(`| ${label} | ${shares.join(" | ")} |`);
  }
}

function printCorrelations(problems: readonly VerifiedProblem[]): void {
  const pairs = [
    ["stallCount", "treeCount"],
    ["pairingStallCount", "treeCount"],
    ["combiningStallCount", "treeCount"],
    ["matchedTentCount", "treeCount"],
    ["matchedTentCount", "stallCount"],
    ["entryRatio", "stallCount"],
    // 組と、数字と組は、どちらも手詰まりの内数。
    ["stallCount", "combiningStallCount"],
    ["pairingStallCount", "combiningStallCount"],
  ] as const;
  console.log("\n## レベルの中の順位相関（A5・B4）");
  console.log(
    `| L | ${pairs.map(([left, right]) => `${featureLabels[left]} × ${featureLabels[right]}`).join(" | ")} |`,
  );
  console.log(`|---|${pairs.map(() => "---").join("|")}|`);
  function measure(group: readonly VerifiedProblem[]): string {
    return pairs
      .map(
        ([left, right]) =>
          measureRankCorrelation(
            group.map(({ features }) => features[left]),
            group.map(({ features }) => features[right]),
          )?.toFixed(2) ?? "-",
      )
      .join(" | ");
  }
  for (const [label, group] of groupProblems(
    problems,
    ({ difficulty }) => `L${difficulty}`,
  )) {
    console.log(`| ${label} | ${measure(group)} |`);
  }
  const levels = problems.map(({ difficulty }) => Number(difficulty));
  const sizes = problems.map(({ features }) => features.size);
  console.log(
    `一辺とレベルの順位相関 ${measureRankCorrelation(sizes, levels)?.toFixed(2)}`,
  );
}

function transformBoard(
  { board, solution }: TentsSolvedLayout,
  transform: CellTransform,
): TentsBoard {
  const { size, squares } = board;
  const movedSquares = [...squares];
  const movedSolution = [...solution];
  squares.forEach((square, cellIndex) => {
    const [target = cellIndex] = transformCells(size, [cellIndex], transform);
    movedSquares[target] = square;
    movedSolution[target] = solution[cellIndex] ?? null;
  });
  return {
    size,
    squares: movedSquares,
    ...countTentsByLine(size, movedSolution),
  };
}

function printOrientationCheck(problems: readonly VerifiedProblem[]): void {
  const changed = problems.filter(({ difficulty, layout }) =>
    listSymmetryTransforms(layout.board.size)
      .slice(1)
      .some(
        (transform) =>
          describeLevel(
            analyzeTentsDifficulty({
              board: transformBoard(layout, transform),
            }),
          ) !== difficulty,
      ),
  );
  console.log(
    `\n回転・反転の残り7通りのどれかで、レベルが変わる問題（A3）: ${changed.length}`,
  );
}

function findCloseProblems(problems: readonly VerifiedProblem[]): string[] {
  const close: string[] = [];
  for (const [, group] of groupProblems(problems, ({ entry }) =>
    String(entry[1]),
  )) {
    const layouts = group.map(({ entry }) => createTreeLayout(entry));
    layouts.forEach((layout, index) => {
      for (let other = 0; other < index; other += 1) {
        const otherLayout = layouts[other];
        if (
          otherLayout &&
          countLayoutDifference(otherLayout, layout) <= closeLayoutDifference
        ) {
          close.push(
            `${group[other]?.entry[0]} と ${group[index]?.entry[0]}: 木の置き方が近い`,
          );
        }
      }
    });
  }
  return close;
}

type SameSolutionPair = {
  numbers: [number, number];
  crossesLevels: boolean;
};

/** テントの置き方が、回転・反転のどれかで同じになる組。 */
function findSameSolutions(
  problems: readonly VerifiedProblem[],
): SameSolutionPair[] {
  const seenByKey = new Map<string, VerifiedProblem[]>();
  return problems.flatMap((problem) => {
    const { size } = problem.layout.board;
    const tents = problem.layout.solution.flatMap((placement, cellIndex) =>
      placement === "tent" ? [cellIndex] : [],
    );
    const orientations = listSymmetryTransforms(size).map((transform) =>
      toCellSet(transformCells(size, tents, transform)),
    );
    const smallest = orientations.reduce((left, right) =>
      left < right ? left : right,
    );
    const key = `${size}:${smallest}`;
    const seen = seenByKey.get(key) ?? [];
    seenByKey.set(key, [...seen, problem]);
    return seen.map(
      ({ entry, difficulty }): SameSolutionPair => ({
        numbers: [entry[0], problem.entry[0]],
        crossesLevels: difficulty !== problem.difficulty,
      }),
    );
  });
}

/** 一辺と、手詰まりごとの読みと未定のマスの数の並び。同じなら、立ち止まる所の順と重さが同じになる。 */
function getSolvePathKey({ layout, stalls }: VerifiedProblem): string {
  return [
    layout.board.size,
    ...stalls.map(
      ({ reading, undecidedCellCount }) => `${reading}${undecidedCellCount}`,
    ),
  ].join(" ");
}

function printSolvePathRepeats(problems: readonly VerifiedProblem[]): void {
  console.log(
    "\n## 解く手順の重なり（一辺と、手詰まりの読みと未定の数の並び。E3）",
  );
  console.log(
    "| L | 問題 | 種類 | 1問だけの種類 | いちばん多い並び | その問題の数 |",
  );
  console.log("|---|---|---|---|---|---|");
  for (const [label, group] of groupProblems(
    problems,
    ({ difficulty }) => `L${difficulty}`,
  )) {
    const repeats = groupProblems(group, getSolvePathKey)
      .map(([key, { length }]) => ({ key, length }))
      .sort((left, right) => right.length - left.length);
    const [largest] = repeats;
    const uniqueCount = repeats.filter(({ length }) => length === 1).length;
    console.log(
      `| ${label} | ${group.length} | ${repeats.length} | ${uniqueCount} | ${largest?.key} | ${largest?.length} |`,
    );
  }
}

function describeProblem({
  difficulty,
  entry,
  features,
  stalls,
}: VerifiedProblem): string {
  const problemId = createProblemId(toTentsPoolIdentity(entry));
  const trail = stalls
    .map(
      ({ reading, undecidedCellCount }) => `${reading}(${undecidedCellCount})`,
    )
    .join(" ");
  return `L${difficulty} ${features.size}×${features.size} 木${features.treeCount} 入口${features.entryRatio.toFixed(2)} /puzzles/tents/play/${problemId}\n    ${trail}`;
}

/** 特徴の中央値にいちばん近い問題。 */
function findTypicalProblem(
  problems: readonly VerifiedProblem[],
): VerifiedProblem | undefined {
  const keys = [
    "stallCount",
    "pairingStallCount",
    "combiningStallCount",
    "matchedTentCount",
    "narrowestStallRatio",
    "entryRatio",
    "treeCount",
  ] as const satisfies readonly FeatureKey[];
  const scales = keys.map((key) => {
    const values = problems
      .map(({ features }) => features[key])
      .sort((left, right) => left - right);
    return {
      key,
      median: quantile(values, 0.5),
      spread: quantile(values, 0.9) - quantile(values, 0.1) || 1,
    };
  });
  return findSmallest(problems, ({ features }) =>
    scales.reduce(
      (sum, { key, median, spread }) =>
        sum + Math.abs(features[key] - median) / spread,
      0,
    ),
  );
}

function findSmallest(
  problems: readonly VerifiedProblem[],
  measure: (problem: VerifiedProblem) => number,
): VerifiedProblem | undefined {
  return problems.reduce<VerifiedProblem | undefined>(
    (smallest, problem) =>
      smallest === undefined || measure(problem) < measure(smallest)
        ? problem
        : smallest,
    undefined,
  );
}

function printNotableProblems(problems: readonly VerifiedProblem[]): void {
  function ofLevel(difficulty: TentsDifficulty): VerifiedProblem[] {
    return problems.filter((problem) => problem.difficulty === difficulty);
  }
  /** 数字と組を合わせる手詰まりを、ほかの手詰まりより重く見た読みの重さ。 */
  function weigh({ features }: VerifiedProblem): number {
    return features.combiningStallCount * 100 + features.stallCount;
  }
  const boundaries = [
    [7, "1", "2"],
    [8, "2", "3"],
    [9, "3", "4"],
    [10, "4", "5"],
  ] as const;
  const notable = [
    ...difficultyLevels.map(
      ({ id }) => [`L${id} 代表`, findTypicalProblem(ofLevel(id))] as const,
    ),
    ["L5 最弱", findSmallest(ofLevel("5"), weigh)] as const,
    ...boundaries.flatMap(([size, ...levels]) =>
      levels.map(
        (level) =>
          [
            `境界 ${size}×${size} L${level}`,
            findTypicalProblem(
              ofLevel(level).filter(({ features }) => features.size === size),
            ),
          ] as const,
      ),
    ),
    ["L5 最も重い", findSmallest(ofLevel("5"), (problem) => -weigh(problem))],
    ["L4 最も重い", findSmallest(ofLevel("4"), (problem) => -weigh(problem))],
    [
      "L1 入口最狭",
      findSmallest(ofLevel("1"), ({ features }) => features.entryRatio),
    ],
  ] as const;
  console.log("\n## 代表・境界・異常な問題（未定のマスの数を括弧に書く）");
  for (const [label, problem] of notable) {
    console.log(`- ${label}: ${problem ? describeProblem(problem) : "無し"}`);
  }
}

function printNaivePlays(
  problems: readonly VerifiedProblem[],
  problemsPerLevel: number,
): void {
  const tries = 3;
  const guessesPerTree = 5;
  console.log(
    `\n## 素朴な解き方（D1。各レベルの先頭から ${problemsPerLevel} 問 × ${tries} 回、仮に張る上限は木の数 × ${guessesPerTree}）`,
  );
  console.log(
    "| L | 解き方 | 同じ木の2つを赤くする | 解けた割合 | 1度も戻さず解けた割合 | 戻した回数（解けた回） | 仮に張った数 ÷ 木の数（解けた回） | 全部の回を戻し1回以下で解けた問題の割合 |",
  );
  console.log("|---|---|---|---|---|---|---|---|");
  for (const { id } of difficultyLevels) {
    const boards = problems
      .filter(({ difficulty }) => difficulty === id)
      .slice(0, problemsPerLevel)
      .map(({ entry, layout }) => ({
        number: entry[0],
        board: createTentsReadingBoard(layout.board),
      }));
    for (const policy of tentsNaivePolicies) {
      for (const marksSameTree of [true, false]) {
        const playsByProblem = boards.map(({ number, board }) =>
          Array.from({ length: tries }, (_, attempt) => ({
            treeCount: board.treeIndices.length,
            ...playTentsNaively(
              board,
              policy,
              { marksSameTree },
              createProblemSeededRandom(
                `tents-naive:${number}:${policy}:${attempt}`,
              ),
              board.treeIndices.length * guessesPerTree,
            ),
          })),
        );
        const plays = playsByProblem.flat();
        const solved = plays.filter((play) => play.solved);
        const unbroken = solved.filter(({ undoCount }) => undoCount === 0);
        const nearlyUnbroken = playsByProblem.filter((tried) =>
          tried.every(({ solved, undoCount }) => solved && undoCount <= 1),
        );
        console.log(
          `| ${id} | ${policy} | ${marksSameTree ? "する" : "しない"} | ${formatNumber(solved.length / plays.length)} | ${formatNumber(unbroken.length / plays.length)} | ${describeDistribution(solved.map(({ undoCount }) => undoCount))} | ${describeDistribution(solved.map(({ guessCount, treeCount }) => guessCount / treeCount))} | ${formatNumber(nearlyUnbroken.length / playsByProblem.length)} |`,
        );
      }
    }
  }
}

function verifyPool(): void {
  const startedAt = performance.now();
  const failures: string[] = [];
  const problems = difficultyLevels.flatMap(({ id }) => {
    const entries = listTentsPoolEntries(id);
    const isOrdered = entries.every(
      ([candidateNumber], index) =>
        index === 0 || (entries[index - 1]?.[0] ?? 0) < candidateNumber,
    );
    if (!isOrdered) {
      failures.push(`L${id}: 候補番号の順に並んでいない`);
    }
    return entries.flatMap((entry) => {
      const problem = verifyEntry(id, entry, failures);
      return problem ? [problem] : [];
    });
  });

  for (const { id } of difficultyLevels) {
    const identities = listTentsPoolEntries(id).map(toTentsPoolIdentity);
    const conditions = identities.map((identity) => identity.conditions);
    console.log(
      `L${id}: ${identities.length}問。一辺 ${countBy(conditions, ({ size }) => String(size))}。木 ${countBy(conditions, ({ treeCount }) => `${treeCount}本`)}。付け方 ${countBy(conditions, ({ treePlacement }) => treePlacement)}`,
    );
  }

  console.log("\n## 特徴（10/50/90 と最小〜最大。B1・B3・C1・C3）");
  printFeatureTable(
    groupProblems(problems, ({ difficulty }) => `L${difficulty}`),
  );
  console.log("\n## 同じ一辺での隣のレベル（B2・C2）");
  printFeatureTable(
    groupProblems(
      problems,
      ({ difficulty, entry }) => `L${difficulty} ${entry[1]}×${entry[1]}`,
    ),
  );
  console.log("\n## 並びの前半と後半（E2）");
  printFeatureTable(
    difficultyLevels.flatMap(({ id }) => {
      const group = problems.filter(({ difficulty }) => difficulty === id);
      const middle = Math.floor(group.length / 2);
      return [
        [`L${id} 前半`, group.slice(0, middle)],
        [`L${id} 後半`, group.slice(middle)],
      ] as const;
    }),
  );
  printReadingTable(problems);
  printCorrelations(problems);
  printOrientationCheck(problems);
  printNotableProblems(problems);

  const closeProblems = findCloseProblems(problems);
  failures.push(...closeProblems);
  console.log(
    `\n木の置き方が${closeLayoutDifference}マス以下しか違わない組（回転・反転の重複を含む。E3）: ${closeProblems.length}`,
  );

  const sameSolutions = findSameSolutions(problems);
  const crossing = sameSolutions.filter(({ crossesLevels }) => crossesLevels);
  console.log(
    `テントの置き方が同じ組（回転・反転を含む。E3）: 同じレベルの中 ${sameSolutions.length - crossing.length}、レベルをまたぐ ${crossing.length}${crossing.map(({ numbers }) => ` （${numbers.join(" と ")}）`).join("")}`,
  );

  printSolvePathRepeats(problems);

  const json = readFileSync(outputPath);
  console.log(
    `\n問題集: ${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト`,
  );
  const selectionTimes = difficultyLevels.flatMap(({ id }) =>
    Array.from({ length: 200 }, (_, attempt) => {
      const selectedAt = performance.now();
      selectTentsProblemForDifficulty(id, `verify-${attempt}`);
      return performance.now() - selectedAt;
    }),
  );
  console.log(`選んで復元する時間: ${describeDistribution(selectionTimes)} ms`);

  const naiveCount = readOption("naive");
  if (naiveCount !== undefined) {
    printNaivePlays(problems, Number(naiveCount));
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
