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
  assessLightUpDifficulty,
  type LightUpDifficulty,
  listLightUpGenerationConditions,
} from "@/games/light-up/difficulty";
import {
  analyzeLightUpBoardRows,
  analyzeLightUpDifficulty,
  createLightUpSolveWorkload,
  type LightUpDifficultyAnalysis,
} from "@/games/light-up/problem/difficulty-analysis";
import {
  type LightUpChainApplication,
  summarizeLightUpLookaheads,
  traceLightUpHumanSolve,
} from "@/games/light-up/problem/generation/human-solver";
import {
  type LightUpPlacementPolicy,
  playLightUpByGuessing,
  playLightUpByPlacing,
} from "@/games/light-up/problem/generation/naive-solver";
import {
  createLightUpReadingBoard,
  type LightUpReadingBoard,
} from "@/games/light-up/problem/generation/reading-board";
import { generateLightUpProblem } from "@/games/light-up/problem/generator";
import {
  LIGHT_UP_GENERATOR_VERSION,
  type LightUpGenerationConditions,
  type LightUpProblemIdentity,
} from "@/games/light-up/problem/problem";
import {
  decodeLightUpPoolProblem,
  encodeLightUpPoolBoard,
  type LightUpProblemPool,
  type LightUpProblemPoolEntry,
  listLightUpPoolEntries,
  toLightUpPoolEntry,
  toLightUpPooledProblem,
  toLightUpPoolIdentity,
} from "@/games/light-up/problem/problem-pool";
import { selectLightUpProblemForDifficulty } from "@/games/light-up/problem-selection";
import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import { isLightUpSolved } from "@/games/light-up/puzzle/rules";
import { createProblemSeededRandom } from "@/games/problem-seed";

const defaultPerLevel = 500;
const candidatesPerLevel = 1_000_000;

const usage = `Usage: bun run --cwd problem-pools generate light-up [options]

レベルごとに、そのレベルの盤面と生成条件（listLightUpGenerationConditions）を候補番号の順に巡回して候補を作り、
分析・分類する。レベル 1 から順に、候補番号の順で、そのレベルに分類された候補を採る。ただし、黒いマスの置き方
（数字を無視し、回転・反転でそろえて比べる）が、問題集の同じ一辺のどの問題とも2マス以下しか違わない候補は除く。

Options:
  --per-level <n>    レベルごとの問題数 (default: ${defaultPerLevel})
  --jobs <n>         並列ワーカー数 (default: 4)
  --block <n>        1つのワーカーに渡す候補数 (default: 500)
  --cache-dir <d>    調べた候補をレベルごとに <d> へ追記し、あれば読んで続きから作る
  --deadline <s>     この秒数を過ぎたら新しい候補を流さず、調べた分を残して終える（終わっていなければ終了コード 3）
  --verify           生成せず、同梱の問題集の全問を identity から作り直して盤面が同じかを確かめ、盤面から分析・分類し直して
                     レベルと作業の量が同じかを確かめ、重複・分布・生成条件の内訳・JSON の大きさ・選択時間を出す
  --naive <n>        --verify と一緒に使う。各レベル n 問に素朴な解き方を3回ずつ当てる（検査 D1）`;

const outputPath = new URL(
  "../../frontend/src/games/light-up/problem/problem-pool.json",
  import.meta.url,
);

/** 分類に使う特徴と、分布を見るための特徴。 */
type CandidateFeatures = {
  whiteCellCount: number;
  bulbCount: number;
  clueCount: number;
  unnumberedBlackShare: number;
  lookaheadStallCount: number;
  clueLookaheadStallCount: number;
  lightLookaheadStallCount: number;
  chainStallCount: number;
  deepChainStallCount: number;
  deepestChainDepth: number;
  endgameStallCount: number;
  sharpStallCount: number;
  narrowestStallRatio: number;
  entryRatio: number;
  firstStallDecidedRatio: number;
  lightBulbShare: number;
  exactNodeCount: number;
};

/**
 * 調べた候補。`outcome` は `rejected:<理由>`・`invalid`・`unsupported`・`requires-trial`・`unlisted`・
 * `level-<n>` のどれか。盤面と特徴は、分析できた候補だけに持つ。
 */
type Candidate = {
  index: number;
  milliseconds: number;
  outcome: string;
  board?: string;
  features?: CandidateFeatures;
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
  difficulty: LightUpDifficulty,
  index: number,
): LightUpProblemIdentity {
  const conditions = listLightUpGenerationConditions(difficulty);
  return {
    generatorVersion: LIGHT_UP_GENERATOR_VERSION,
    seed: String(Number(difficulty) * candidatesPerLevel + index),
    conditions: conditions[index % conditions.length]!,
  };
}

function summarizeFeatures(
  analysis: LightUpDifficultyAnalysis,
): CandidateFeatures | undefined {
  if (analysis.status !== "analyzed") {
    return undefined;
  }
  const { scale, reading } = analysis;
  return {
    whiteCellCount: scale.whiteCellCount,
    bulbCount: scale.bulbCount,
    clueCount: scale.clueCount,
    unnumberedBlackShare: scale.unnumberedBlackShare,
    lookaheadStallCount: reading.lookaheadStallCount,
    clueLookaheadStallCount: reading.clueLookaheadStallCount,
    lightLookaheadStallCount: reading.lightLookaheadStallCount,
    chainStallCount: reading.chainStallCount,
    deepChainStallCount: reading.deepChainStallCount,
    deepestChainDepth: reading.deepestChainDepth,
    endgameStallCount: reading.endgameStallCount,
    sharpStallCount: reading.sharpStallCount,
    narrowestStallRatio: reading.narrowestStallRatio,
    entryRatio: reading.entryRatio,
    firstStallDecidedRatio: reading.firstStallDecidedRatio,
    lightBulbShare: reading.lightBulbShare,
    exactNodeCount: scale.exactNodeCount,
  };
}

function describeOutcome(analysis: LightUpDifficultyAnalysis): string {
  const assessment = assessLightUpDifficulty(analysis);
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
  difficulty: LightUpDifficulty,
  index: number,
): Candidate {
  const startedAt = performance.now();
  const result = generateLightUpProblem(createIdentity(difficulty, index));
  if (result.status === "rejected") {
    return {
      index,
      milliseconds: performance.now() - startedAt,
      outcome: `rejected:${result.reason}`,
    };
  }
  const features = summarizeFeatures(result.difficultyAnalysis);
  return {
    index,
    milliseconds: performance.now() - startedAt,
    outcome: describeOutcome(result.difficultyAnalysis),
    ...(features && {
      board: encodeLightUpPoolBoard(result.problem.board),
      features,
    }),
  };
}

function runWorker(args: readonly string[]): void {
  const [difficulty, start, count] = args;
  const end = Number(start) + Number(count);
  for (let index = Number(start); index < end; index += 1) {
    console.log(
      JSON.stringify(evaluateCandidate(difficulty as LightUpDifficulty, index)),
    );
  }
}

type Batch = { difficulty: LightUpDifficulty; start: number; count: number };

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
    .filter((line) => line.length > 0)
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

/** 回転・反転（8通り）でそろえた盤面の表記のうち最小のもの。`ignoresClues` では数字を `#` とみなす。 */
function createCanonicalKey(
  encodedBoard: string,
  ignoresClues: boolean,
): string {
  const rows = encodedBoard.split("/");
  const size = rows.length;
  const keys = listSymmetryTransforms(size).map((transform) => {
    const cells = new Array<string>(size * size);
    rows.forEach((cellsInRow, row) => {
      Array.from(cellsInRow).forEach((cell, column) => {
        const [toRow, toColumn] = transform(row, column);
        cells[toRow * size + toColumn] =
          ignoresClues && cell !== "." ? "#" : cell;
      });
    });
    return cells.join("");
  });
  return keys.sort()[0]!;
}

type LevelSelection = {
  chosen: Candidate[];
  scannedCount: number;
  duplicateCount: number;
};

/** 黒いマスの置き方がこのマス数以下しか違わない問題は、数字と解が違っても見た目が近いので、問題集に並べない。 */
const closeLayoutDifference = 2;

/**
 * レベル 1 から順に、候補番号の順で、そのレベルに分類され、黒いマスの置き方（回転・反転でそろえる）が
 * 問題集のどの問題とも {@link closeLayoutDifference} マスより多く違う候補を採る。
 * 置き方が同じ問題は数字だけが違う近い問題なので、回転・反転の重複と一緒に除く。
 */
function selectProblems(
  candidatesByLevel: ReadonlyMap<LightUpDifficulty, readonly Candidate[]>,
  perLevel: number,
): Map<LightUpDifficulty, LevelSelection> {
  const takenBoardsBySize = new Map<number, string[]>();
  const selections = new Map<LightUpDifficulty, LevelSelection>();
  for (const { id } of difficultyLevels) {
    const candidates = candidatesByLevel.get(id) ?? [];
    const chosen: Candidate[] = [];
    let scannedCount = 0;
    let duplicateCount = 0;
    for (const candidate of candidates) {
      if (chosen.length >= perLevel) {
        break;
      }
      scannedCount += 1;
      const { board } = candidate;
      if (candidate.outcome !== `level-${id}` || !board) {
        continue;
      }
      const size = board.split("/").length;
      const taken = takenBoardsBySize.get(size) ?? [];
      const isClose = taken.some(
        (other) => countLayoutDifference(board, other) <= closeLayoutDifference,
      );
      if (isClose) {
        duplicateCount += 1;
        continue;
      }
      takenBoardsBySize.set(size, [...taken, board]);
      chosen.push(candidate);
    }
    selections.set(id, { chosen, scannedCount, duplicateCount });
  }
  return selections;
}

function readCache(
  cacheDirectory: string | undefined,
  difficulty: LightUpDifficulty,
): Candidate[] {
  if (cacheDirectory === undefined) {
    return [];
  }
  const path = `${cacheDirectory}/level-${difficulty}.jsonl`;
  if (!existsSync(path)) {
    return [];
  }
  const candidatesByIndex = new Map<number, Candidate>();
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (line.length > 0) {
      const candidate = JSON.parse(line) as Candidate;
      candidatesByIndex.set(candidate.index, candidate);
    }
  }
  // 並列で調べた順に追記するので、候補番号が 0 から途切れずに続く所までを使う。
  const candidates: Candidate[] = [];
  for (
    let candidate = candidatesByIndex.get(0);
    candidate;
    candidate = candidatesByIndex.get(candidates.length)
  ) {
    candidates.push(candidate);
  }
  return candidates;
}

function quantile(sortedValues: readonly number[], ratio: number): number {
  if (sortedValues.length === 0) {
    return Number.NaN;
  }
  const position = (sortedValues.length - 1) * ratio;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const lowerValue = sortedValues[lower]!;
  return lowerValue + (sortedValues[upper]! - lowerValue) * (position - lower);
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const sorted = [...values].sort((left, right) => left - right);
  return `${[0.1, 0.5, 0.9].map((ratio) => formatNumber(quantile(sorted, ratio))).join("/")} (${formatNumber(sorted[0] ?? Number.NaN)}〜${formatNumber(sorted.at(-1) ?? Number.NaN)})`;
}

const featureLabels = {
  whiteCellCount: "白いマス",
  bulbCount: "カメラ",
  clueCount: "数字",
  unnumberedBlackShare: "数字の無い割合",
  lookaheadStallCount: "先読み",
  clueLookaheadStallCount: "数字の先読み",
  lightLookaheadStallCount: "視界の先読み",
  chainStallCount: "2手先以上",
  deepChainStallCount: "3手先",
  deepestChainDepth: "最も深い先読み",
  endgameStallCount: "終盤の先読み",
  sharpStallCount: "一か所の気づき",
  narrowestStallRatio: "見つけにくさ narrow",
  entryRatio: "入口 entry",
  firstStallDecidedRatio: "最初の手詰まりまで",
  lightBulbShare: "視界で決まるカメラ",
  exactNodeCount: "一意性の局面",
} as const satisfies Record<keyof CandidateFeatures, string>;

function printFeatureTable(
  rowsByLevel: ReadonlyMap<string, readonly CandidateFeatures[]>,
): void {
  const keys = Object.keys(featureLabels) as (keyof CandidateFeatures)[];
  console.log(
    `| L | 件数 | ${keys.map((key) => featureLabels[key]).join(" | ")} |`,
  );
  console.log(`|---|---|${keys.map(() => "---").join("|")}|`);
  for (const [label, features] of rowsByLevel) {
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

function describeConditions({
  blackDensity,
  pointSymmetric,
  clueRemovalCheck,
  clueKeepRatio,
}: LightUpGenerationConditions): string {
  return `${blackDensity}/${pointSymmetric ? "sym" : "free"}/${clueRemovalCheck}/${clueKeepRatio}`;
}

function printGenerationReport(
  candidatesByLevel: ReadonlyMap<LightUpDifficulty, readonly Candidate[]>,
  selections: ReadonlyMap<LightUpDifficulty, LevelSelection>,
): void {
  console.log("\n## 収率（候補番号の順に、採り終えた位置まで。E1）");
  console.log(
    "| L | 採った | 見た候補 | 候補/問 | 内訳 | 重複で除いた | CPU 秒（和） | CPU 秒/問 | 1候補 平均 / p95 ms |",
  );
  console.log("|---|---|---|---|---|---|---|---|---|");
  for (const { id } of difficultyLevels) {
    const selection = selections.get(id);
    if (!selection) {
      continue;
    }
    const scanned = (candidatesByLevel.get(id) ?? []).slice(
      0,
      selection.scannedCount,
    );
    const milliseconds = scanned
      .map(({ milliseconds: value }) => value)
      .sort((left, right) => left - right);
    const total = milliseconds.reduce((sum, value) => sum + value, 0) / 1000;
    const chosenCount = selection.chosen.length;
    console.log(
      `| ${id} | ${chosenCount} | ${scanned.length} | ${formatNumber(scanned.length / Math.max(chosenCount, 1))} | ${countBy(scanned, ({ outcome }) => outcome)} | ${selection.duplicateCount} | ${total.toFixed(0)} | ${formatNumber(total / Math.max(chosenCount, 1))} | ${formatNumber((total * 1000) / Math.max(scanned.length, 1))} / ${formatNumber(quantile(milliseconds, 0.95))} |`,
    );
  }
  console.log("\n## 盤面の一辺ごとの収率");
  for (const { id } of difficultyLevels) {
    const selection = selections.get(id);
    if (!selection) {
      continue;
    }
    const scanned = (candidatesByLevel.get(id) ?? []).slice(
      0,
      selection.scannedCount,
    );
    const conditions = listLightUpGenerationConditions(id);
    function sizeOf(candidate: Candidate): string {
      return String(conditions[candidate.index % conditions.length]!.size);
    }
    const chosenSizes = new Set(selection.chosen);
    console.log(
      `L${id}: 見た候補 ${countBy(scanned, sizeOf)} / 採った ${countBy(
        scanned.filter((candidate) => chosenSizes.has(candidate)),
        sizeOf,
      )}`,
    );
  }
}

async function generatePool(): Promise<void> {
  const perLevel = readPositiveInteger("per-level", defaultPerLevel);
  const jobs = readPositiveInteger("jobs", 4);
  const block = readPositiveInteger("block", 500);
  const deadlineSeconds = readOption("deadline");
  const deadline =
    deadlineSeconds === undefined
      ? Number.POSITIVE_INFINITY
      : performance.now() + Number(deadlineSeconds) * 1000;
  const cacheDirectory = readOption("cache-dir");
  if (cacheDirectory !== undefined) {
    mkdirSync(cacheDirectory, { recursive: true });
  }
  const candidatesByLevel = new Map<LightUpDifficulty, Candidate[]>(
    difficultyLevels.map(({ id }) => [id, readCache(cacheDirectory, id)]),
  );
  const startedAt = performance.now();

  while (true) {
    const selections = selectProblems(candidatesByLevel, perLevel);
    const batches: Batch[] = [];
    for (const { id } of difficultyLevels) {
      const selection = selections.get(id)!;
      const candidates = candidatesByLevel.get(id)!;
      if (selection.chosen.length >= perLevel) {
        continue;
      }
      const hitCount = candidates.filter(
        ({ outcome }) => outcome === `level-${id}`,
      ).length;
      const rate = Math.max(hitCount, 1) / Math.max(candidates.length, 1);
      const needed = perLevel - selection.chosen.length;
      const width = Math.min(
        Math.max(Math.ceil((needed / rate) * 1.1), block),
        block * jobs * 4,
      );
      for (
        let start = candidates.length;
        start < candidates.length + width;
        start += block
      ) {
        batches.push({ difficulty: id, start, count: block });
      }
    }
    if (batches.length === 0) {
      break;
    }
    if (performance.now() > deadline) {
      console.log(
        `期限を過ぎたので止める: ${difficultyLevels
          .map(
            ({ id }) =>
              `L${id} ${selections.get(id)!.chosen.length}/${perLevel}`,
          )
          .join("、")}`,
      );
      process.exit(3);
    }
    const queue = [...batches];
    const results = new Map<Batch, Candidate[]>();
    await Promise.all(
      Array.from({ length: jobs }, async () => {
        for (let batch = queue.shift(); batch; batch = queue.shift()) {
          const candidates = await runBatch(batch);
          results.set(batch, candidates);
          if (cacheDirectory !== undefined) {
            appendFileSync(
              `${cacheDirectory}/level-${batch.difficulty}.jsonl`,
              `${candidates.map((candidate) => JSON.stringify(candidate)).join("\n")}\n`,
            );
          }
          if (performance.now() > deadline) {
            queue.length = 0;
          }
        }
      }),
    );
    for (const batch of batches) {
      const candidates = results.get(batch);
      if (candidates) {
        candidatesByLevel.get(batch.difficulty)!.push(...candidates);
      }
    }
    for (const candidates of candidatesByLevel.values()) {
      candidates.sort((left, right) => left.index - right.index);
      const firstGap = candidates.findIndex(
        (candidate, position) => candidate.index !== position,
      );
      if (firstGap >= 0) {
        candidates.length = firstGap;
      }
    }
    console.log(
      `${((performance.now() - startedAt) / 1000).toFixed(0)}秒: ${difficultyLevels
        .map(({ id }) => `L${id} 候補 ${candidatesByLevel.get(id)!.length}`)
        .join("、")}`,
    );
  }

  const selections = selectProblems(candidatesByLevel, perLevel);
  const pool: LightUpProblemPool = {
    generatorVersion: LIGHT_UP_GENERATOR_VERSION,
    levels: Object.fromEntries(
      difficultyLevels.map(({ id }) => [
        id,
        selections.get(id)!.chosen.map((candidate) => {
          const problem = decodeLightUpPoolProblem(candidate.board!);
          const analysis = analyzeLightUpDifficulty(problem);
          if (analysis.status !== "analyzed") {
            throw new Error(`${candidate.board}: ${analysis.status}`);
          }
          return toLightUpPoolEntry(
            createIdentity(id, candidate.index),
            problem.board,
            createLightUpSolveWorkload(analysis),
          );
        }),
      ]),
    ) as unknown as LightUpProblemPool["levels"],
  };
  writeFileSync(outputPath, formatPoolJson(pool));
  printGenerationReport(candidatesByLevel, selections);
  printFeatureTable(
    new Map(
      difficultyLevels.map(({ id }) => [
        id,
        selections.get(id)!.chosen.map((candidate) => candidate.features!),
      ]),
    ),
  );
}

/** 1問を1行にして、差分を読みやすくする。 */
function formatPoolJson(pool: LightUpProblemPool): string {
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

function runNaivePlays(
  entriesByLevel: ReadonlyMap<
    LightUpDifficulty,
    readonly LightUpProblemPoolEntry[]
  >,
  problemsPerLevel: number,
): void {
  const tries = 3;
  const budgetFactor = 5;
  console.log(
    `\n## 素朴な解き方（D1。各レベルの先頭から ${problemsPerLevel} 問 × ${tries} 回、手数の上限は解のカメラの数 × ${budgetFactor}）`,
  );
  console.log(
    "| L | 解き方 | 解けた割合 | 1回目で解けた割合 | 戻した回数（全回） | 手数 ÷ カメラ（解けた回） |",
  );
  console.log("|---|---|---|---|---|---|");
  for (const [difficulty, entries] of entriesByLevel) {
    for (const policy of ["random", "greedy", "guess"] as const) {
      const results = entries.slice(0, problemsPerLevel).flatMap((entry) => {
        const board = createLightUpReadingBoard(entry[5].split("/"));
        const analysis = analyzeLightUpDifficulty(
          decodeLightUpPoolProblem(entry[5]),
        );
        const bulbCount =
          analysis.status === "analyzed" ? analysis.scale.bulbCount : 1;
        return Array.from({ length: tries }, (_, attempt) => {
          const random = createProblemSeededRandom(
            `light-up-naive:${entry[0]}:${policy}:${attempt}`,
          );
          const budget = bulbCount * budgetFactor;
          const result =
            policy === "guess"
              ? playLightUpByGuessing(board, random, budget)
              : playLightUpByPlacing(
                  board,
                  policy satisfies LightUpPlacementPolicy,
                  random,
                  budget,
                );
          return { ...result, bulbCount };
        });
      });
      const solved = results.filter((result) => result.solved);
      console.log(
        `| ${difficulty} | ${policy} | ${formatNumber(solved.length / results.length)} | ${formatNumber(results.filter((result) => result.solvedFirstTry).length / results.length)} | ${describeDistribution(results.map((result) => result.undoCount))} | ${solved.length > 0 ? describeDistribution(solved.map((result) => result.moveCount / result.bulbCount)) : "-"} |`,
      );
    }
  }
}

/** 読むモデルの解を、盤面のマスの並びの置いたものへ直す。 */
function toSolutionPlacements(
  board: LightUpReadingBoard,
  solution: Uint8Array,
): LightUpPlacement[] {
  const placements = new Array<LightUpPlacement>(
    board.height * board.width,
  ).fill(null);
  solution.forEach((bulb, cellIndex) => {
    if (bulb === 1) {
      placements[
        (board.cellRows[cellIndex] ?? 0) * board.width +
          (board.cellColumns[cellIndex] ?? 0)
      ] = "bulb";
    }
  });
  return placements;
}

/** 視界の読みだけで決まった（数字の読みで何も決まらなかった）基本の読みの回が続いた最長。 */
function countLongestLightOnlyRun(
  rounds: readonly {
    clueBulbCount: number;
    clueBlockedCount: number;
    lightBulbCount: number;
  }[],
): number {
  let longest = 0;
  let current = 0;
  for (const round of rounds) {
    const lightOnly =
      round.clueBulbCount === 0 &&
      round.clueBlockedCount === 0 &&
      round.lightBulbCount > 0;
    current = lightOnly ? current + 1 : 0;
    longest = Math.max(longest, current);
  }
  return longest;
}

/** 連鎖の先読みの当て方を変えて分類し直したレベル（数え方の変種。検査 A3）。 */
function assessWithChainApplication(
  encodedBoard: string,
  chainApplication: LightUpChainApplication,
  maximumChainDepth: number,
): string {
  const analysis = analyzeLightUpDifficulty(
    decodeLightUpPoolProblem(encodedBoard),
  );
  if (analysis.status !== "analyzed") {
    return analysis.status;
  }
  const trace = traceLightUpHumanSolve(
    createLightUpReadingBoard(encodedBoard.split("/")),
    maximumChainDepth,
    chainApplication,
  );
  if (trace.status !== "solved") {
    return trace.status;
  }
  const lookaheads = summarizeLightUpLookaheads(trace.stalls);
  return describeOutcome({
    ...analysis,
    requiresTrial: lookaheads.trialStallCount > 0,
    reading: { ...analysis.reading, ...lookaheads },
  });
}

/** 黒いマスの置き方（数字を無視）を、回転・反転の8通りで比べた違うマスの数の最小。 */
function countLayoutDifference(left: string, right: string): number {
  const leftRows = left.split("/");
  const rightRows = right.split("/");
  const size = leftRows.length;
  return Math.min(
    ...listSymmetryTransforms(size).map((transform) => {
      let difference = 0;
      for (let row = 0; row < size; row += 1) {
        for (let column = 0; column < size; column += 1) {
          const [toRow, toColumn] = transform(row, column);
          const leftBlack = leftRows[row]?.[column] !== ".";
          const rightBlack = rightRows[toRow]?.[toColumn] !== ".";
          difference += leftBlack === rightBlack ? 0 : 1;
        }
      }
      return difference;
    }),
  );
}

/**
 * 解をプレイ側の判定に通し、単調さと近い問題（検査 E3）と、連鎖の先読みを深さを混ぜて当てる変種（A3）を測る。
 * 解が判定を通らなかった問題を返す。
 */
function measureSolutionsAndMonotony(): string[] {
  const failures: string[] = [];
  console.log("\n## 解の判定と単調さ（E3）");
  console.log(
    "| L | 解がプレイ側の判定を通らない | 手筋の指紋の重複（問題の数） | 視界の読みだけで続く回の最長 | 最初の手詰まりまでに決まる割合 |",
  );
  console.log("|---|---|---|---|---|");
  for (const { id } of difficultyLevels) {
    const fingerprints = new Map<string, number>();
    const runs: number[] = [];
    const firstStall: number[] = [];
    let unsolved = 0;
    for (const entry of listLightUpPoolEntries(id)) {
      const encodedBoard = entry[5];
      const board = createLightUpReadingBoard(encodedBoard.split("/"));
      const trace = traceLightUpHumanSolve(board);
      if (trace.status !== "solved") {
        unsolved += 1;
        failures.push(`L${id} ${entry[0]}: 読むモデルで解けない`);
        continue;
      }
      const placements = toSolutionPlacements(board, trace.solution);
      if (
        !isLightUpSolved(
          decodeLightUpPoolProblem(encodedBoard).board,
          placements,
        )
      ) {
        unsolved += 1;
        failures.push(`L${id} ${entry[0]}: 解がプレイ側の判定を通らない`);
      }
      const fingerprint = `${trace.stalls
        .map(({ kind, depth, cellCount }) => `${kind}${depth}x${cellCount}`)
        .join(",")}|${trace.basicRounds.length}`;
      fingerprints.set(fingerprint, (fingerprints.get(fingerprint) ?? 0) + 1);
      runs.push(countLongestLightOnlyRun(trace.basicRounds));
      firstStall.push(trace.firstStallDecidedRatio);
    }
    const duplicated = [...fingerprints.values()]
      .filter((count) => count > 1)
      .reduce((sum, count) => sum + count, 0);
    console.log(
      `| ${id} | ${unsolved} | ${duplicated}（指紋 ${fingerprints.size} 種） | ${describeDistribution(runs)} | ${describeDistribution(firstStall)} |`,
    );
  }

  console.log(
    `\n## 黒いマスの置き方が${closeLayoutDifference}マス以下しか違わない組（E3。同じ一辺、回転・反転でそろえて比べる）`,
  );
  const entriesBySize = new Map<number, { level: string; board: string }[]>();
  for (const { id } of difficultyLevels) {
    for (const entry of listLightUpPoolEntries(id)) {
      const size = entry[5].split("/").length;
      entriesBySize.set(size, [
        ...(entriesBySize.get(size) ?? []),
        { level: id, board: entry[5] },
      ]);
    }
  }
  for (const [size, entries] of [...entriesBySize].sort(
    ([left], [right]) => left - right,
  )) {
    const close: string[] = [];
    for (let left = 0; left < entries.length; left += 1) {
      for (let right = left + 1; right < entries.length; right += 1) {
        const difference = countLayoutDifference(
          entries[left]!.board,
          entries[right]!.board,
        );
        if (difference <= closeLayoutDifference) {
          close.push(
            `L${entries[left]!.level}/L${entries[right]!.level} ${difference}マス`,
          );
        }
      }
    }
    if (close.length > 0) {
      failures.push(
        `${size}×${size}: 黒いマスの置き方が近い組 ${close.length}`,
      );
    }
    console.log(
      `${size}×${size}: ${entries.length}問、近い組 ${close.length}${close.length > 0 ? `（${countBy(close, (pair) => pair)}）` : ""}`,
    );
  }

  console.log("\n## 連鎖の先読みで、深さを混ぜて反証を全部当てる変種（A3）");
  // 深さ2（3手先）までの反証だけを全部当てる変種と、調べる深さ3（4手先）までの反証を全部当てる変種。
  for (const maximumChainDepth of [2, 3]) {
    for (const id of ["4", "5"] as const) {
      const entries = listLightUpPoolEntries(id);
      const outcomes = entries.map((entry) =>
        assessWithChainApplication(entry[5], "all-depths", maximumChainDepth),
      );
      const changed = outcomes.filter((outcome) => outcome !== `level-${id}`);
      console.log(
        `深さ${maximumChainDepth}まで L${id}: レベルが変わる ${changed.length}/${entries.length}（${countBy(changed, (outcome) => outcome) || "なし"}）`,
      );
    }
  }
  return failures;
}

function transposeRows(rows: readonly string[]): string[] {
  return rows.map((_, column) => rows.map((row) => row[column]).join(""));
}

function rotateRows(rows: readonly string[]): string[] {
  return transposeRows(rows).map((row) => Array.from(row).reverse().join(""));
}

function verifyPool(): void {
  const startedAt = performance.now();
  const failures: string[] = [];
  const featuresByLevel = new Map<string, CandidateFeatures[]>();
  const entriesByLevel = new Map<
    LightUpDifficulty,
    readonly LightUpProblemPoolEntry[]
  >();
  const fullKeys = new Set<string>();
  const layoutKeys = new Set<string>();
  let fullDuplicateCount = 0;
  let layoutDuplicateCount = 0;
  let regenerationMilliseconds = 0;
  let analysisMilliseconds = 0;

  for (const { id } of difficultyLevels) {
    const entries = listLightUpPoolEntries(id);
    entriesByLevel.set(id, entries);
    const features: CandidateFeatures[] = [];
    let previousNumber = -1;
    for (const entry of entries) {
      const identity = toLightUpPoolIdentity(entry);
      const encodedBoard = entry[5];
      const label = `L${id} ${identity.seed}`;
      if (entry[0] <= previousNumber) {
        failures.push(`${label}: 候補番号の順に並んでいない`);
      }
      previousNumber = entry[0];
      const expectedConditions = createIdentity(
        id,
        entry[0] - Number(id) * candidatesPerLevel,
      ).conditions;
      if (
        describeConditions(expectedConditions) !==
          describeConditions(identity.conditions) ||
        expectedConditions.size !== identity.conditions.size
      ) {
        failures.push(`${label}: 候補番号と生成条件が合わない`);
      }

      const regeneratedAt = performance.now();
      const regenerated = generateLightUpProblem(identity);
      regenerationMilliseconds += performance.now() - regeneratedAt;
      if (
        regenerated.status !== "generated" ||
        encodeLightUpPoolBoard(regenerated.problem.board) !== encodedBoard
      ) {
        failures.push(`${label}: identity から同じ盤面が作れない`);
      }

      const analyzedAt = performance.now();
      const analysis = analyzeLightUpDifficulty(
        decodeLightUpPoolProblem(encodedBoard),
      );
      const assessment = assessLightUpDifficulty(analysis);
      analysisMilliseconds += performance.now() - analyzedAt;
      if (assessment.status !== "classified" || assessment.difficulty !== id) {
        failures.push(`${label}: 分析し直すと ${describeOutcome(analysis)}`);
      }
      if (
        analysis.status === "analyzed" &&
        JSON.stringify(createLightUpSolveWorkload(analysis)) !==
          JSON.stringify(toLightUpPooledProblem(entry).workload)
      ) {
        failures.push(`${label}: 作業の量が分析し直した値と合わない`);
      }
      const summary = summarizeFeatures(analysis);
      if (summary) {
        features.push(summary);
      }

      const fullKey = createCanonicalKey(encodedBoard, false);
      fullDuplicateCount += fullKeys.has(fullKey) ? 1 : 0;
      fullKeys.add(fullKey);
      const layoutKey = createCanonicalKey(encodedBoard, true);
      layoutDuplicateCount += layoutKeys.has(layoutKey) ? 1 : 0;
      layoutKeys.add(layoutKey);
    }
    featuresByLevel.set(id, features);
    console.log(
      `L${id}: ${entries.length}問。一辺 ${countBy(entries, (entry) => String(toLightUpPoolIdentity(entry).conditions.size))}`,
    );
    console.log(
      `  密度 ${countBy(entries, (entry) => String(entry[1]))}。点対称 ${countBy(entries, (entry) => String(entry[2]))}。外し方 ${countBy(entries, (entry) => entry[3])}。数字を残す目安 ${countBy(entries, (entry) => String(entry[4]))}`,
    );
  }

  console.log("\n## 採った問題の特徴（10/50/90 と最小〜最大。B1・B3・C1・C3）");
  printFeatureTable(featuresByLevel);

  console.log("\n## 同じ一辺での隣のレベル（B2・C2）");
  const bySize = new Map<string, CandidateFeatures[]>();
  for (const { id } of difficultyLevels) {
    listLightUpPoolEntries(id).forEach((entry, position) => {
      const key = `L${id} ${toLightUpPoolIdentity(entry).conditions.size}×${toLightUpPoolIdentity(entry).conditions.size}`;
      const feature = featuresByLevel.get(id)?.[position];
      if (feature) {
        bySize.set(key, [...(bySize.get(key) ?? []), feature]);
      }
    });
  }
  printFeatureTable(bySize);

  console.log("\n## 黒いマスの点対称の有無（D3）");
  const bySymmetry = new Map<string, CandidateFeatures[]>();
  for (const { id } of difficultyLevels) {
    listLightUpPoolEntries(id).forEach((entry, position) => {
      const key = `L${id} ${entry[2] === 1 ? "点対称" : "対称なし"}`;
      const feature = featuresByLevel.get(id)?.[position];
      if (feature) {
        bySymmetry.set(key, [...(bySymmetry.get(key) ?? []), feature]);
      }
    });
  }
  printFeatureTable(bySymmetry);

  console.log("\n## 盤面の向きを変えて分類し直す（A3）");
  for (const { id } of difficultyLevels) {
    const changed = listLightUpPoolEntries(id).filter((entry) =>
      [transposeRows, rotateRows].some((transform) => {
        const assessment = assessLightUpDifficulty(
          analyzeLightUpBoardRows(transform(entry[5].split("/"))),
        );
        return (
          assessment.status !== "classified" || assessment.difficulty !== id
        );
      }),
    ).length;
    console.log(`L${id}: 転置か90度回転でレベルが変わる問題 ${changed}`);
  }

  console.log("\n## 並び（前半と後半。E2）");
  const halves = new Map<string, CandidateFeatures[]>();
  for (const [id, features] of featuresByLevel) {
    const middle = Math.floor(features.length / 2);
    halves.set(`L${id} 前半`, features.slice(0, middle));
    halves.set(`L${id} 後半`, features.slice(middle));
  }
  printFeatureTable(halves);

  const json = readFileSync(outputPath);
  console.log(
    `\n問題集: ${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト`,
  );
  console.log(
    `回転・反転でそろえた重複 ${fullDuplicateCount}、黒いマスの置き方の重複 ${layoutDuplicateCount}`,
  );
  console.log(
    `作り直し ${(regenerationMilliseconds / 1000).toFixed(1)} 秒、分析し直し ${(analysisMilliseconds / 1000).toFixed(1)} 秒`,
  );

  const selectionTimes = difficultyLevels.flatMap(({ id }) =>
    Array.from({ length: 200 }, (_, attempt) => {
      const selectedAt = performance.now();
      selectLightUpProblemForDifficulty(id, `verify-${attempt}`);
      return performance.now() - selectedAt;
    }),
  );
  console.log(`選んで復元する時間: ${describeDistribution(selectionTimes)} ms`);

  const naiveCount = readOption("naive");
  if (naiveCount !== undefined) {
    runNaivePlays(entriesByLevel, Number(naiveCount));
  }

  failures.push(...measureSolutionsAndMonotony());

  console.log(
    `\n確かめた時間 ${((performance.now() - startedAt) / 1000).toFixed(1)} 秒`,
  );
  if (fullDuplicateCount > 0 || layoutDuplicateCount > 0) {
    failures.push("重複がある");
  }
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
