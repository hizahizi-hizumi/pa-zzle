import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import {
  assessPipePuzzleDifficulty,
  PIPE_PUZZLE_MINIMUM_STRAIGHT_RATIO,
  type PipePuzzleDifficulty,
  pipePuzzleBoardSizes,
  pipePuzzleLevelCombinations,
} from "@/games/pipe-puzzle/difficulty";
import {
  analyzePipePuzzleDifficulty,
  createPipePuzzleReadingFeatures,
  createPipePuzzleSolveWorkload,
  getPipePuzzleStraightRatio,
  listPipePuzzleAnswerTurns,
  type PipePuzzleDifficultyAnalysis,
} from "@/games/pipe-puzzle/problem/difficulty-analysis";
import { countPipePuzzleSolutions } from "@/games/pipe-puzzle/problem/generation/exact-solver";
import {
  type PipePuzzleReadingTrace,
  solvePipePuzzleAsHuman,
} from "@/games/pipe-puzzle/problem/generation/human-solver";
import {
  playPipePuzzleByChasingWater,
  playPipePuzzleByGuessing,
  playPipePuzzleByWideningWater,
} from "@/games/pipe-puzzle/problem/generation/naive-solver";
import {
  createPipePuzzleSimilarityForms,
  isSimilarPipePuzzle,
  measurePipePuzzleDistance,
  type PipePuzzleSimilarityForms,
} from "@/games/pipe-puzzle/problem/generation/similarity";
import {
  findLevelChangingVariants,
  generatePipePuzzleProblem,
  type PipePuzzleGenerationResult,
  pipePuzzleReadingVariants,
} from "@/games/pipe-puzzle/problem/generator";
import {
  PIPE_PUZZLE_GENERATOR_VERSION,
  type PipePuzzleGenerationConditions,
  type PipePuzzleProblemIdentity,
} from "@/games/pipe-puzzle/problem/problem";
import {
  decodePipePuzzleBoard,
  encodePipePuzzleBoard,
  listPipePuzzlePoolEntries,
  listPipePuzzlePoolProblemIds,
  type PipePuzzlePooledProblem,
  type PipePuzzleProblemPool,
  type PipePuzzleProblemPoolEntry,
  readPipePuzzleProblemFeatures,
  toPipePuzzlePooledProblem,
} from "@/games/pipe-puzzle/problem/problem-pool";
import { selectPipePuzzleProblemById } from "@/games/pipe-puzzle/problem-selection";
import {
  createUnlockedPipePuzzleState,
  type PipePuzzleBoard,
} from "@/games/pipe-puzzle/puzzle/board";
import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";
import { turnPipePuzzlePipe } from "@/games/pipe-puzzle/puzzle/transitions";
import { createProblemSeededRandom } from "@/games/problem-seed";
import { countOccurrences } from "../toolkit/counts";
import {
  appendJsonLines,
  resumeJsonLines,
  takeContiguous,
} from "../toolkit/jsonl";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import {
  correlateRanks,
  interpolatedQuantile,
  sortAscending,
} from "../toolkit/statistics";
import { defineWorkers, drainQueue, isWorkerProcess } from "../toolkit/workers";

const defaultPerLevel = 500;

const treesPerStream = 1_000_000;

/** 図鑑の番号の順に遊んだとき、この数だけ前までの問題とは、種類の数を似せない。 */
const spacedProblemCount = 3;

/** 仮に向ける段と本数の並びが同じ問題を、レベルと盤の大きさの組の中で、この割合までしか採らない。 */
const sameTrialSequenceRatio = 0.3;

const usage = `Usage: bun run --cwd problem-pools generate pipe-puzzle [options]

レベルと盤の大きさの組ごとに、番号の順に1本ずつ木を作り、つなぎ目を作り変えてそのレベルの問題にする。1本の木から採るのは1問。
盤の大きさごとに同じ数を、番号の順に採る。まっすぐのパイプが少ない問題と、同じレベルで先に採った問題とよく似た問題
（isSimilarPipePuzzle）と、仮に向ける段と本数の並びが同じ問題の${sameTrialSequenceRatio * 100}%を超える分を除く。並びは、大きさを均等に混ぜ、前の${spacedProblemCount}問と種類の数が近い問題を後へ送る。
問題は番号だけから決まるので、並べて作っても途中から再開しても、同じ問題集になる。

Options:
  --per-level <n>    レベルごとの問題数 (default: ${defaultPerLevel})
  --jobs <n>         並列ワーカー数 (default: 4)
  --max-trees <n>    組ごとの木の数の上限。達してもそろわなければ失敗で終える (default: 5000)
  --cache-dir <d>    作った結果を組ごとに <d> へ追記し、同じ版の生成器で作った分があれば読んで続きから作る
  --deadline <s>     この秒数を過ぎたら新しい木を始めず、作った分を残して終える（終わっていなければ終了コード 3）
  --verify           生成せず、同梱の問題集の全問を、種類の並びだけから確かめ直す。答えの数を読みとは別の方法で数え、
                     読み直してレベルと作業の量を比べ、採り方の決まりを全問の組から数え直し、分布・大きさ・選択時間を出す
  --regenerate <n>   --verify と一緒に使う。各レベル n 問を identity から作り直して、同じ問題かを確かめる
  --naive <n>        --verify と一緒に使う。各レベル n 問に素朴な解き方を5回ずつ当てる`;

const options = readToolOptions(usage, {
  values: [
    "per-level",
    "jobs",
    "max-trees",
    "deadline",
    "cache-dir",
    "regenerate",
    "naive",
  ],
  flags: ["verify"],
});

const outputPath = new URL(
  "../../frontend/src/games/pipe-puzzle/problem/problem-pool.json",
  import.meta.url,
);

type AnalyzedDifficulty = Extract<
  PipePuzzleDifficultyAnalysis,
  { status: "analyzed" }
>;

/** 1本の木から作った結果。狙ったレベルに届かなかった木は `entry` を持たない。 */
type Attempt = {
  index: number;
  milliseconds: number;
  candidateCount: number;
  unstableCounts: PipePuzzleGenerationResult["unstableCounts"];
  entry?: PipePuzzleProblemPoolEntry;
};

/** レベルと盤の大きさの組。seed の頭に番号を付け、組どうしで同じ seed を使わない。 */
type Stream = {
  key: string;
  number: number;
  conditions: PipePuzzleGenerationConditions;
};

function describeSize({
  columns,
  rows,
}: Pick<PipePuzzleBoard, "columns" | "rows">): string {
  return `${columns}x${rows}`;
}

const streams: readonly Stream[] = difficultyLevels
  .flatMap(({ id }) =>
    pipePuzzleBoardSizes[id].map((size) => ({ difficulty: id, ...size })),
  )
  .map((conditions, index) => ({
    key: `L${conditions.difficulty}-${describeSize(conditions)}`,
    number: index + 1,
    conditions,
  }));

const streamByKey = new Map(streams.map((stream) => [stream.key, stream]));

function createIdentity(
  { number, conditions }: Stream,
  index: number,
): PipePuzzleProblemIdentity {
  return {
    generatorVersion: PIPE_PUZZLE_GENERATOR_VERSION,
    seed: String(number * treesPerStream + index),
    conditions,
  };
}

type Quota = { stream: Stream; count: number };

/** 盤の大きさごとに同じ数。割り切れない分は、先に並べた大きさへ回す。 */
function listQuotas(
  difficulty: PipePuzzleDifficulty,
  perLevel: number,
): Quota[] {
  const sameLevel = streams.filter(
    ({ conditions }) => conditions.difficulty === difficulty,
  );
  return sameLevel.map((stream, index) => ({
    stream,
    count:
      Math.floor(perLevel / sameLevel.length) +
      (index < perLevel % sameLevel.length ? 1 : 0),
  }));
}

type TreeJob = { streamKey: string; index: number };

function attemptTree({ streamKey, index }: TreeJob): Attempt {
  const startedAt = performance.now();
  const identity = createIdentity(streamByKey.get(streamKey)!, index);
  const result = generatePipePuzzleProblem(identity);
  const { candidateCount, unstableCounts } = result;
  const milliseconds = Math.round(performance.now() - startedAt);
  if (result.status === "rejected") {
    return { index, milliseconds, candidateCount, unstableCounts };
  }
  const { problem, workload } = result;
  return {
    index,
    milliseconds,
    candidateCount,
    unstableCounts,
    entry: [
      identity.seed,
      encodePipePuzzleBoard(problem.board),
      workload.requiredTurnCount,
      workload.trialPipeCount,
    ],
  };
}

const workers = defineWorkers(import.meta.url, { attemptTree });

type StreamSelection = Quota & {
  chosen: PipePuzzleProblemPoolEntry[];
  scannedCount: number;
  generatedCount: number;
  fewStraightCount: number;
  similarCount: number;
  repeatedSequenceCount: number;
};

/** 仮に向けた回ごとの「段/本数」を、順に並べたもの。仮に向けない問題では空。 */
function describeTrialSequence({
  trials,
}: Pick<PipePuzzleReadingTrace, "trials">): string {
  return trials
    .map(({ stepCount, pipeCount }) => `${stepCount}/${pipeCount}`)
    .join(" ");
}

type ReadEntry = { forms: PipePuzzleSimilarityForms; trialSequence: string };

const readEntries = new Map<string, ReadEntry>();

function readEntry(encodedPipes: string): ReadEntry {
  const known = readEntries.get(encodedPipes);
  if (known) {
    return known;
  }
  const board = decodePipePuzzleBoard(encodedPipes);
  const solve = solvePipePuzzleAsHuman(board);
  if (solve.status !== "solved") {
    throw new Error(`${encodedPipes}: ${solve.status}`);
  }
  const created = {
    forms: createPipePuzzleSimilarityForms(board, solve.answer),
    trialSequence: describeTrialSequence(solve),
  };
  readEntries.set(encodedPipes, created);
  return created;
}

/** 組ごとに番号の順で、まっすぐが少なくなく、先に採った問題と似ていたり、同じ読みの並びに偏ったりしない問題を採る。 */
function selectProblems(
  attemptsByStream: ReadonlyMap<string, readonly Attempt[]>,
  perLevel: number,
): StreamSelection[] {
  return difficultyLevels.flatMap(({ id }) => {
    const takenForms: PipePuzzleSimilarityForms[] = [];
    return listQuotas(id, perLevel).map(({ stream, count }) => {
      const selection: StreamSelection = {
        stream,
        count,
        chosen: [],
        scannedCount: 0,
        generatedCount: 0,
        fewStraightCount: 0,
        similarCount: 0,
        repeatedSequenceCount: 0,
      };
      const sequenceCounts = new Map<string, number>();
      for (const { entry } of attemptsByStream.get(stream.key)!) {
        if (selection.chosen.length >= count) {
          break;
        }
        selection.scannedCount += 1;
        if (!entry) {
          continue;
        }
        selection.generatedCount += 1;
        const [, encodedPipes] = entry;
        if (
          getPipePuzzleStraightRatio(decodePipePuzzleBoard(encodedPipes)) <
          PIPE_PUZZLE_MINIMUM_STRAIGHT_RATIO
        ) {
          selection.fewStraightCount += 1;
          continue;
        }
        const { forms, trialSequence } = readEntry(encodedPipes);
        const sequenceCount = sequenceCounts.get(trialSequence) ?? 0;
        if (
          trialSequence !== "" &&
          sequenceCount >= Math.floor(count * sameTrialSequenceRatio)
        ) {
          selection.repeatedSequenceCount += 1;
          continue;
        }
        if (takenForms.some((taken) => isSimilarPipePuzzle(forms, taken))) {
          selection.similarCount += 1;
          continue;
        }
        sequenceCounts.set(trialSequence, sequenceCount + 1);
        takenForms.push(forms);
        selection.chosen.push(entry);
      }
      return selection;
    });
  });
}

function interleaveSelections(
  selections: readonly StreamSelection[],
): PipePuzzleProblemPoolEntry[] {
  return selections
    .flatMap(({ chosen }, order) =>
      chosen.map((entry, index) => ({
        position: (index + 0.5) / chosen.length,
        order,
        entry,
      })),
    )
    .sort(
      (left, right) =>
        left.position - right.position || left.order - right.order,
    )
    .map(({ entry }) => entry);
}

function countPipes(
  { pipes }: PipePuzzleBoard,
  kind: PipePuzzleBoard["pipes"][number],
): number {
  return pipes.filter((other) => other === kind).length;
}

/** 続けて遊ぶと同じ盤に見えうるほど、種類の数が近いか。行き止まりの数は三つまたの数から、曲がりの数は残りから決まる。 */
function hasSimilarPipeCounts(
  left: PipePuzzleProblemPoolEntry,
  right: PipePuzzleProblemPoolEntry,
): boolean {
  const leftBoard = decodePipePuzzleBoard(left[1]);
  const rightBoard = decodePipePuzzleBoard(right[1]);
  return (
    describeSize(leftBoard) === describeSize(rightBoard) &&
    Math.abs(
      countPipes(leftBoard, "straight") - countPipes(rightBoard, "straight"),
    ) +
      Math.abs(countPipes(leftBoard, "tee") - countPipes(rightBoard, "tee")) <=
      1
  );
}

function isCrowdedAt(
  entries: readonly PipePuzzleProblemPoolEntry[],
  index: number,
): boolean {
  return entries
    .slice(
      Math.max(0, index - spacedProblemCount),
      index + spacedProblemCount + 1,
    )
    .some(
      (other) =>
        other !== entries[index] &&
        hasSimilarPipeCounts(entries[index]!, other),
    );
}

/** 後へ送る先が残っていなかった問題を、どちらの周りとも種類の数が近くならない、同じ大きさの問題と入れ替える。 */
function swapCrowdedEntries(
  entries: readonly PipePuzzleProblemPoolEntry[],
): PipePuzzleProblemPoolEntry[] {
  return entries.reduce<PipePuzzleProblemPoolEntry[]>(
    (arranged, _, index) => {
      if (!isCrowdedAt(arranged, index)) {
        return arranged;
      }
      const size = describeEntrySize(arranged[index]!);
      for (const [target, other] of arranged.entries()) {
        if (describeEntrySize(other) !== size) {
          continue;
        }
        const swapped = arranged
          .with(index, other)
          .with(target, arranged[index]!);
        if (!isCrowdedAt(swapped, index) && !isCrowdedAt(swapped, target)) {
          return swapped;
        }
      }
      return arranged;
    },
    [...entries],
  );
}

function describeEntrySize([
  ,
  encodedPipes,
]: PipePuzzleProblemPoolEntry): string {
  return describeSize(decodePipePuzzleBoard(encodedPipes));
}

/** 大きさの順を崩さずに、前の `spacedProblemCount` 問のどれかと種類の数が近い問題を後へ送る。 */
function spaceSimilarPipeCounts(
  entries: readonly PipePuzzleProblemPoolEntry[],
): PipePuzzleProblemPoolEntry[] {
  const waitingBySize = Map.groupBy(entries, describeEntrySize);
  const arranged: PipePuzzleProblemPoolEntry[] = [];
  for (const entry of entries) {
    const waiting = waitingBySize.get(describeEntrySize(entry))!;
    const previous = arranged.slice(-spacedProblemCount);
    const index = waiting.findIndex(
      (candidate) =>
        !previous.some((other) => hasSimilarPipeCounts(candidate, other)),
    );
    arranged.push(...waiting.splice(Math.max(index, 0), 1));
  }
  return swapCrowdedEntries(arranged);
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const sorted = sortAscending(values);
  return `${[0.1, 0.5, 0.9].map((ratio) => formatNumber(interpolatedQuantile(sorted, ratio))).join("/")} (${formatNumber(sorted[0] ?? Number.NaN)}〜${formatNumber(sorted.at(-1) ?? Number.NaN)})`;
}

function formatPercent(part: number, whole: number): string {
  return `${((part / whole) * 100).toFixed(0)}%`;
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

const variantLabels = {
  orientation: "盤の向きを変える",
  "one-by-one": "1つずつ外す",
  "fewest-pipes": "本数の少ない順に探す",
  counting: "狭い所の口の数を数える",
} as const satisfies Record<(typeof pipePuzzleReadingVariants)[number], string>;

function printGenerationReport(
  attemptsByStream: ReadonlyMap<string, readonly Attempt[]>,
  selections: readonly StreamSelection[],
): void {
  console.log("\n## 収率と時間（採り終えた番号まで。E1・E2）");
  printTable(
    [
      "組",
      "採った",
      "始めた木",
      "問題になった",
      "まっすぐが少なくて除いた",
      "似ていて除いた",
      "読みの並びが多くて除いた",
      ...pipePuzzleReadingVariants.map(
        (variant) =>
          `${variantLabels[variant]}とレベルが変わって採らなかった盤`,
      ),
      "1問あたりの候補",
      "1候補 ms",
      "CPU 秒/採った問",
      "1本の木の秒",
    ],
    selections.map(
      ({
        stream,
        chosen,
        scannedCount,
        generatedCount,
        fewStraightCount,
        similarCount,
        repeatedSequenceCount,
      }) => {
        const scanned = attemptsByStream
          .get(stream.key)!
          .slice(0, scannedCount);
        const milliseconds = scanned.reduce(
          (sum, attempt) => sum + attempt.milliseconds,
          0,
        );
        const candidateCount = scanned.reduce(
          (sum, attempt) => sum + attempt.candidateCount,
          0,
        );
        return [
          stream.key,
          chosen.length,
          scannedCount,
          `${generatedCount}（${formatPercent(generatedCount, scannedCount)}）`,
          fewStraightCount,
          similarCount,
          repeatedSequenceCount,
          ...pipePuzzleReadingVariants.map((variant) =>
            scanned.reduce(
              (sum, { unstableCounts }) => sum + unstableCounts[variant],
              0,
            ),
          ),
          (candidateCount / generatedCount).toFixed(0),
          (milliseconds / candidateCount).toFixed(2),
          (milliseconds / 1000 / chosen.length).toFixed(2),
          describeDistribution(
            scanned.map((attempt) => attempt.milliseconds / 1000),
          ),
        ];
      },
    ),
  );
  const attempts = [...attemptsByStream.values()].flat();
  console.log(
    `\n始めた木 ${attempts.length}、CPU ${(attempts.reduce((sum, { milliseconds }) => sum + milliseconds, 0) / 1000).toFixed(0)} 秒`,
  );
}

const smallestBatchTreeCount = 16;

function planTrees(
  attemptsByStream: ReadonlyMap<string, readonly Attempt[]>,
  selections: readonly StreamSelection[],
  maximumTrees: number,
): TreeJob[] {
  return selections.flatMap(({ stream, count, chosen }) => {
    const shortage = count - chosen.length;
    const start = attemptsByStream.get(stream.key)!.length;
    if (shortage === 0) {
      return [];
    }
    if (start >= maximumTrees) {
      throw new Error(
        `${stream.key}: ${start} 本の木で ${chosen.length}/${count} 問しかそろわない`,
      );
    }
    const rate =
      start === 0 ? 1 : Math.max(chosen.length, 1) / Math.max(start, 1);
    const treeCount = Math.min(
      Math.max(Math.ceil(shortage / rate), smallestBatchTreeCount),
      maximumTrees - start,
    );
    return Array.from({ length: treeCount }, (_, offset) => ({
      streamKey: stream.key,
      index: start + offset,
    }));
  });
}

/** 子プロセスの起動を減らすため、軽い木をまとめて1つの仕事にする。 */
const treesPerProcess = 4;

async function generatePool(): Promise<void> {
  const perLevel = options.readPositiveInteger("per-level", defaultPerLevel);
  const jobs = options.readPositiveInteger("jobs", 4);
  const maximumTrees = options.readPositiveInteger("max-trees", 5000);
  const deadline = options.has("deadline")
    ? performance.now() + options.readPositiveInteger("deadline", 1) * 1000
    : Number.POSITIVE_INFINITY;
  const cacheDirectory = options.read("cache-dir");
  if (cacheDirectory !== undefined) {
    mkdirSync(cacheDirectory, { recursive: true });
  }
  function getCachePath(streamKey: string): string {
    return `${cacheDirectory}/v${PIPE_PUZZLE_GENERATOR_VERSION}-${streamKey}.jsonl`;
  }
  const attemptsByStream = new Map(
    streams.map(({ key }) => [
      key,
      cacheDirectory === undefined
        ? []
        : takeContiguous(
            resumeJsonLines<Attempt>(getCachePath(key)),
            ({ index }) => index,
          ),
    ]),
  );
  const startedAt = performance.now();

  while (true) {
    const selections = selectProblems(attemptsByStream, perLevel);
    const queue = planTrees(attemptsByStream, selections, maximumTrees);
    const chosenCount = selections.reduce(
      (sum, { chosen }) => sum + chosen.length,
      0,
    );
    console.log(
      `${((performance.now() - startedAt) / 1000).toFixed(0)} 秒: ${chosenCount} 問`,
    );
    if (queue.length === 0) {
      writePool(selections);
      printGenerationReport(attemptsByStream, selections);
      return;
    }
    if (performance.now() > deadline) {
      console.log("期限を過ぎたので止める");
      process.exit(3);
    }
    const batches = Array.from(
      { length: Math.ceil(queue.length / treesPerProcess) },
      (_, batch) =>
        queue.slice(batch * treesPerProcess, (batch + 1) * treesPerProcess),
    );
    await drainQueue(
      batches,
      jobs,
      async (batch) => {
        const attempts = await workers.runInOneProcess("attemptTree", batch);
        batch.forEach(({ streamKey }, index) => {
          const attempt = attempts[index]!;
          attemptsByStream.get(streamKey)!.push(attempt);
          if (cacheDirectory !== undefined) {
            appendJsonLines(getCachePath(streamKey), [attempt]);
          }
        });
      },
      deadline,
    );
    for (const [key, attempts] of attemptsByStream) {
      attemptsByStream.set(
        key,
        takeContiguous(attempts, ({ index }) => index),
      );
    }
  }
}

function writePool(selections: readonly StreamSelection[]): void {
  const levels = Object.fromEntries(
    difficultyLevels.map(({ id }) => [
      id,
      spaceSimilarPipeCounts(
        interleaveSelections(
          selections.filter(
            ({ stream }) => stream.conditions.difficulty === id,
          ),
        ),
      ),
    ]),
  ) as unknown as PipePuzzleProblemPool["levels"];
  writeFileSync(
    outputPath,
    formatPoolJson({ generatorVersion: PIPE_PUZZLE_GENERATOR_VERSION }, levels),
  );
}

type ProblemMeasures = {
  cellCount: number;
  requiredTurnCount: number;
  edgePipeCount: number;
  shapeReadingCount: number;
  deepestTrialStepCount: number;
  widestTrialPipeCount: number;
  trialCount: number;
  trialPipeCount: number;
  trialNeededPipeCount: number;
  trialPipeRatio: number;
  stepCount: number;
  blindSolveChance: number;
  straightPipeRatio: number;
};

const measureLabels = {
  cellCount: "マス",
  requiredTurnCount: "必要なタップ",
  edgePipeCount: "端だけで決まる数",
  shapeReadingCount: "輪・閉じた形の回",
  deepestTrialStepCount: "何段先まで",
  widestTrialPipeCount: "頭に置く数",
  trialCount: "仮に向ける回",
  trialPipeCount: "頭に置く数の合計",
  trialNeededPipeCount: "仮に向けないと残る数",
  trialPipeRatio: "仮に向けないと残る割合",
  stepCount: "決まる段",
  blindSolveChance: "当てて通る見込み",
  straightPipeRatio: "まっすぐの割合",
} as const satisfies Record<keyof ProblemMeasures, string>;

type VerifiedProblem = {
  difficulty: PipePuzzleDifficulty;
  label: string;
  entry: PipePuzzleProblemPoolEntry;
  pooled: PipePuzzlePooledProblem;
  analysis: AnalyzedDifficulty;
  measures: ProblemMeasures;
};

/** 遊ぶときの規則で、答えの向きになるまで1回ずつ回した回数。全部に水が届かなければ `null`。 */
function countTurnsToSolve(
  { problem }: PipePuzzlePooledProblem,
  answerTurns: readonly number[],
): number | null {
  const { board, initialTurns } = problem;
  let state = createUnlockedPipePuzzleState(initialTurns);
  let turnCount = 0;
  answerTurns.forEach((answerTurn, cellIndex) => {
    while (state.turns[cellIndex] !== answerTurn) {
      state = turnPipePuzzlePipe(board, state, cellIndex);
      turnCount += 1;
    }
  });
  return isPipePuzzleSolved(board, state.turns) ? turnCount : null;
}

/** 1問を種類の並びだけから解き直し、問題集に書いてある値と、そのレベルに置いてよい問題かを確かめる。 */
function verifyEntry(
  difficulty: PipePuzzleDifficulty,
  entry: PipePuzzleProblemPoolEntry,
  failures: string[],
): VerifiedProblem | null {
  const pooled = toPipePuzzlePooledProblem(entry, difficulty);
  const { board, initialTurns } = pooled.problem;
  const label = `L${difficulty} ${describeSize(board)} ${entry[0]}`;
  const solutionCount = countPipePuzzleSolutions(board);
  if (solutionCount !== 1) {
    failures.push(`${label}: 答えが ${solutionCount} 通りある`);
    return null;
  }
  const analysis = analyzePipePuzzleDifficulty(board);
  if (analysis.status !== "analyzed") {
    failures.push(`${label}: 分析し直すと ${analysis.status}`);
    return null;
  }
  const { trace, features } = analysis;
  const assessment = assessPipePuzzleDifficulty(analysis);
  if (
    assessment.status !== "classified" ||
    assessment.difficulty !== difficulty
  ) {
    failures.push(
      `${label}: 分類し直すと ${assessment.status === "classified" ? `レベル ${assessment.difficulty}` : assessment.status}`,
    );
  }
  for (const variant of findLevelChangingVariants(
    board,
    trace.answer,
    pipePuzzleLevelCombinations[difficulty],
  )) {
    failures.push(
      `${label}: ${variantLabels[variant]}とレベルの基準から外れる`,
    );
  }
  if (features.straightPipeRatio < PIPE_PUZZLE_MINIMUM_STRAIGHT_RATIO) {
    failures.push(`${label}: まっすぐのパイプが少ない`);
  }
  const workload = createPipePuzzleSolveWorkload(board, initialTurns, trace);
  const turnCount = countTurnsToSolve(
    pooled,
    listPipePuzzleAnswerTurns(board, trace),
  );
  if (
    turnCount !== pooled.workload.requiredTurnCount ||
    workload.trialPipeCount !== pooled.workload.trialPipeCount
  ) {
    failures.push(`${label}: 作業の量が、解き直した値とちがう`);
  }
  return {
    difficulty,
    label,
    entry,
    pooled,
    analysis,
    measures: {
      cellCount: board.pipes.length,
      ...workload,
      edgePipeCount: trace.edgePipeCount,
      shapeReadingCount: features.shapeReadingCount,
      deepestTrialStepCount: features.deepestTrialStepCount,
      widestTrialPipeCount: features.widestTrialPipeCount,
      trialCount: features.trialCount,
      trialNeededPipeCount: Math.round(
        features.trialPipeRatio * board.pipes.length,
      ),
      trialPipeRatio: features.trialPipeRatio,
      stepCount: trace.stepCount,
      blindSolveChance: features.blindSolveChance,
      straightPipeRatio: features.straightPipeRatio,
    },
  };
}

type ProblemsByLevel = ReadonlyMap<
  PipePuzzleDifficulty,
  readonly VerifiedProblem[]
>;

function groupBySize(
  problems: readonly VerifiedProblem[],
): Map<string, VerifiedProblem[]> {
  return Map.groupBy(problems, ({ pooled }) =>
    describeSize(pooled.problem.board),
  );
}

function printMeasures(problemsByLevel: ProblemsByLevel): void {
  const keys = Object.keys(measureLabels) as (keyof ProblemMeasures)[];
  function toRow(
    label: string,
    problems: readonly VerifiedProblem[],
  ): (string | number)[] {
    return [
      label,
      problems.length,
      ...keys.map((key) =>
        describeDistribution(problems.map(({ measures }) => measures[key])),
      ),
    ];
  }
  const headers = ["L", "件数", ...keys.map((key) => measureLabels[key])];
  console.log("\n## 採った問題の特徴（B1・B3・C1・C3）");
  printTable(
    headers,
    [...problemsByLevel].map(([id, problems]) => toRow(id, problems)),
  );
  console.log("\n## 盤の大きさごとの特徴（B2・C2）");
  printTable(
    headers,
    [...problemsByLevel].flatMap(([id, problems]) =>
      [...groupBySize(problems)].map(([size, sameSize]) =>
        toRow(`L${id} ${size}`, sameSize),
      ),
    ),
  );
}

/** 隣り合うレベルから1問ずつ取った組のうち、上のレベルの値が下のレベルの値を超えない組の割合。 */
function printReversals(problemsByLevel: ProblemsByLevel): void {
  const keys = [
    "shapeReadingCount",
    "deepestTrialStepCount",
    "widestTrialPipeCount",
    "trialPipeCount",
    "trialCount",
    "trialNeededPipeCount",
  ] as const satisfies readonly (keyof ProblemMeasures)[];
  const levels = [...problemsByLevel];
  console.log("\n## 隣のレベルと同じか逆の組（B1）");
  printTable(
    ["レベル", ...keys.map((key) => measureLabels[key])],
    levels.slice(1).map(([id, upper], index) => {
      const [lowerId, lower] = levels[index]!;
      return [
        `${lowerId} と ${id}`,
        ...keys.map((key) => {
          const count = upper.reduce(
            (total, { measures }) =>
              total +
              lower.filter((other) => other.measures[key] >= measures[key])
                .length,
            0,
          );
          return `${((count / (upper.length * lower.length)) * 100).toFixed(1)}%`;
        }),
      ];
    }),
  );
}

function printCorrelations(problemsByLevel: ProblemsByLevel): void {
  const pairs = [
    ["trialPipeCount", "requiredTurnCount"],
    ["widestTrialPipeCount", "requiredTurnCount"],
    ["trialPipeRatio", "requiredTurnCount"],
    ["widestTrialPipeCount", "trialCount"],
    ["blindSolveChance", "trialPipeCount"],
    ["trialPipeCount", "cellCount"],
    ["edgePipeCount", "trialPipeCount"],
    ["edgePipeCount", "trialPipeRatio"],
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

function printReadingKinds(problemsByLevel: ProblemsByLevel): void {
  console.log("\n## 読みの種類の現れる問題の割合（B5）");
  printTable(
    ["L", "輪・閉じた形", "1段先", "2段先", "3段先", "4段先"],
    [...problemsByLevel].map(([id, problems]) => [
      id,
      formatPercent(
        problems.filter(({ measures }) => measures.shapeReadingCount > 0)
          .length,
        problems.length,
      ),
      ...[1, 2, 3, 4].map((stepCount) =>
        formatPercent(
          problems.filter(({ analysis }) =>
            analysis.trace.trials.some(
              (trial) => trial.stepCount === stepCount,
            ),
          ).length,
          problems.length,
        ),
      ),
    ]),
  );
}

function verifyTrialSequences(
  problemsByLevel: ProblemsByLevel,
  failures: string[],
): void {
  console.log("\n## 仮に向ける段と本数の並び（B5）");
  printTable(
    ["L", "並びの種類", "多い並び"],
    [...problemsByLevel].map(([id, problems]) => {
      for (const [size, sameSize] of groupBySize(problems)) {
        for (const [sequence, count] of countOccurrences(
          sameSize.map(({ analysis }) => describeTrialSequence(analysis.trace)),
        )) {
          if (
            sequence !== "" &&
            count > Math.floor(sameSize.length * sameTrialSequenceRatio)
          ) {
            failures.push(
              `L${id} ${size}: 仮に向ける並び ${sequence} が ${count} 問ある`,
            );
          }
        }
      }
      const counts = countOccurrences(
        problems.map(({ analysis }) => describeTrialSequence(analysis.trace)),
      ).sort(([, left], [, right]) => right - left);
      return [
        id,
        counts.length,
        counts
          .slice(0, 3)
          .map(
            ([sequence, count]) =>
              `${sequence || "なし"} ${formatPercent(count, problems.length)}`,
          )
          .join("、"),
      ];
    }),
  );
}

/** 分類には使わない、仮に向けるたびの読みの重さ。 */
function printStalls(problemsByLevel: ProblemsByLevel): void {
  console.log("\n## 仮に向けるときの盤（分類に使わない読みの重さ。全部の回）");
  printTable(
    ["L", "回の数", "向きの決まっていないパイプ", "次に外せる向き"],
    [...problemsByLevel].map(([id, problems]) => {
      const trials = problems.flatMap(({ analysis }) => analysis.trace.trials);
      return [
        id,
        trials.length,
        ...(["unsettledPipeCount", "exclusionCount"] as const).map((key) =>
          trials.length === 0
            ? "-"
            : describeDistribution(trials.map((trial) => trial[key])),
        ),
      ];
    }),
  );
}

/** 人の読み方とは見なさず、採るときに確かめない読み方で、レベルがどれだけ変わるか。 */
function printEveryExclusion(problemsByLevel: ProblemsByLevel): void {
  console.log(
    "\n## 同じ段で外せる向きを、盤全体で全部同時に外したとき（A3。採否には使わない）",
  );
  printTable(
    ["L", "範囲外になる", "別のレベルになる"],
    [...problemsByLevel].map(([id, problems]) => {
      const outcomes = problems.map(({ pooled, analysis }) => {
        const { board } = pooled.problem;
        const solve = solvePipePuzzleAsHuman(board, {
          exclusionOrder: "every-fewest-steps",
        });
        if (solve.status !== "solved") {
          return solve.status;
        }
        const assessment = assessPipePuzzleDifficulty({
          status: "analyzed",
          trace: solve,
          features: {
            ...createPipePuzzleReadingFeatures(board, solve),
            blindSolveChance: analysis.features.blindSolveChance,
          },
        });
        return assessment.status === "classified"
          ? assessment.difficulty
          : assessment.status;
      });
      return [
        id,
        formatPercent(
          outcomes.filter((outcome) => outcome === "out-of-range").length,
          outcomes.length,
        ),
        formatPercent(
          outcomes.filter(
            (outcome) => outcome !== "out-of-range" && outcome !== id,
          ).length,
          outcomes.length,
        ),
      ];
    }),
  );
}

/** 図鑑の絞り込みで、まっすぐの数をまとめる幅。 */
const straightCountRangeWidth = 2;

function printZukanFeatures(problemsByLevel: ProblemsByLevel): void {
  console.log("\n## 図鑑の特徴の値の分かれ方");
  printTable(
    [
      "L",
      "まっすぐ",
      `まっすぐ（${straightCountRangeWidth}本ずつ）の種類 / いちばん多い値`,
      "四隅の行き止まり",
      "四隅の種類 / いちばん多い値",
      "無作為の2問で3つとも同じ",
      "マス × まっすぐ",
      "マス × 四隅",
      "まっすぐ × 四隅",
    ],
    [...problemsByLevel].map(([id, problems]) => {
      const features = problems.map(({ pooled }) =>
        readPipePuzzleProblemFeatures(pooled.problem.board),
      );
      function describeSpread(values: readonly number[]): string {
        const counts = countOccurrences(values).map(([, count]) => count);
        return `${counts.length} / ${formatPercent(Math.max(...counts), values.length)}`;
      }
      const straightCounts = features.map(({ straightCount }) => straightCount);
      const straightRanges = straightCounts.map((count) =>
        Math.floor(count / straightCountRangeWidth),
      );
      const cornerCounts = features.map(({ cornerEndCount }) => cornerEndCount);
      const cellCounts = problems.map(({ measures }) => measures.cellCount);
      const sameChoiceCounts = countOccurrences(
        problems.map(
          ({ pooled }, index) =>
            `${describeSize(pooled.problem.board)}|${straightRanges[index]}|${cornerCounts[index]}`,
        ),
      );
      const samePairCount = sameChoiceCounts.reduce(
        (total, [, count]) => total + count * (count - 1),
        0,
      );
      return [
        id,
        describeDistribution(straightCounts),
        describeSpread(straightRanges),
        describeDistribution(cornerCounts),
        describeSpread(cornerCounts),
        formatPercent(samePairCount, problems.length * (problems.length - 1)),
        correlateRanks(cellCounts, straightCounts).toFixed(2),
        correlateRanks(cellCounts, cornerCounts).toFixed(2),
        correlateRanks(straightCounts, cornerCounts).toFixed(2),
      ];
    }),
  );
}

function verifyQuotas(
  problemsByLevel: ProblemsByLevel,
  failures: string[],
): void {
  for (const [id, problems] of problemsByLevel) {
    const entries = listPipePuzzlePoolEntries(id);
    const sizes = groupBySize(problems);
    for (const { stream, count } of listQuotas(id, entries.length)) {
      const actual = sizes.get(describeSize(stream.conditions))?.length ?? 0;
      if (actual !== count) {
        failures.push(`${stream.key}: ${actual} 問（決めた数は ${count}）`);
      }
    }
    console.log(
      `L${id}: ${entries.length} 問。${[...sizes].map(([size, sameSize]) => `${size} ${sameSize.length}`).join("、")}`,
    );
  }
}

function verifyArrangement(
  problemsByLevel: ProblemsByLevel,
  failures: string[],
): void {
  console.log("\n## 並び（E2）");
  printTable(
    [
      "L",
      "同じ大きさの続きの最長",
      `前の${spacedProblemCount}問のどれかと種類の数が近い問題`,
    ],
    [...problemsByLevel].map(([id, problems]) => {
      let longestRun = 0;
      let run = 0;
      let crowdedCount = 0;
      problems.forEach(({ entry, label, pooled }, index) => {
        const size = describeSize(pooled.problem.board);
        const previous = problems[index - 1];
        run =
          previous && describeSize(previous.pooled.problem.board) === size
            ? run + 1
            : 1;
        longestRun = Math.max(longestRun, run);
        if (
          problems
            .slice(Math.max(0, index - spacedProblemCount), index)
            .some((other) => hasSimilarPipeCounts(entry, other.entry))
        ) {
          crowdedCount += 1;
          failures.push(
            `${label}: 前の${spacedProblemCount}問のどれかと種類の数が近い`,
          );
        }
      });
      return [id, longestRun, crowdedCount];
    }),
  );
}

/** 同じレベルの全部の組を比べ、似た組があれば失敗にする。レベルをまたぐ組は、盤全体の違いの最小だけを出す。 */
function verifySimilarity(
  problemsByLevel: ProblemsByLevel,
  failures: string[],
): void {
  console.log("\n## 似た問題（E3。全部の組を、回転・反転でそろえて比べる）");
  const all = [...problemsByLevel.values()].flat().map((problem) => ({
    problem,
    forms: createPipePuzzleSimilarityForms(
      problem.pooled.problem.board,
      problem.analysis.trace.answer,
    ),
  }));
  printTable(
    [
      "L",
      "似た組",
      "種類が違うマスの割合の最小",
      "違うつなぎ目の割合の最小",
      "考えどころの違いの割合の最小",
    ],
    [...problemsByLevel.keys()].map((id) => {
      const sameLevel = all.filter(({ problem }) => problem.difficulty === id);
      let similarCount = 0;
      let cellRatio = Number.POSITIVE_INFINITY;
      let jointRatio = Number.POSITIVE_INFINITY;
      let coreRatio = Number.POSITIVE_INFINITY;
      sameLevel.forEach(({ problem, forms }, index) => {
        for (const other of sameLevel.slice(index + 1)) {
          const { whole, corePipeCount } = measurePipePuzzleDistance(
            forms,
            other.forms,
          );
          if (whole) {
            const cellCount = forms.board.pipes.length;
            cellRatio = Math.min(cellRatio, whole.cellCount / cellCount);
            jointRatio = Math.min(
              jointRatio,
              whole.jointCount / (cellCount - 1),
            );
          }
          if (forms.corePipeCount > 0) {
            coreRatio = Math.min(
              coreRatio,
              corePipeCount /
                Math.max(forms.corePipeCount, other.forms.corePipeCount),
            );
          }
          if (isSimilarPipePuzzle(forms, other.forms)) {
            similarCount += 1;
            failures.push(
              `${problem.label} と ${other.problem.label} が似ている`,
            );
          }
        }
      });
      return [
        id,
        similarCount,
        cellRatio.toFixed(2),
        jointRatio.toFixed(2),
        Number.isFinite(coreRatio) ? coreRatio.toFixed(2) : "-",
      ];
    }),
  );
  let closestAcrossLevels = Number.POSITIVE_INFINITY;
  all.forEach(({ problem, forms }, index) => {
    for (const other of all.slice(index + 1)) {
      if (other.problem.difficulty === problem.difficulty) {
        continue;
      }
      const { whole } = measurePipePuzzleDistance(forms, other.forms);
      if (whole) {
        closestAcrossLevels = Math.min(
          closestAcrossLevels,
          whole.cellCount / forms.board.pipes.length,
        );
      }
    }
  });
  console.log(
    `レベルをまたぐ組で、種類が違うマスの割合の最小 ${closestAcrossLevels.toFixed(2)}`,
  );
}

const naiveAttemptCount = 5;

function printNaivePlays(
  problemsByLevel: ProblemsByLevel,
  problemsPerLevel: number,
): void {
  console.log(
    `\n## 素朴な解き方（D1。各レベルの先頭から ${problemsPerLevel} 問 × ${naiveAttemptCount} 回）`,
  );
  printTable(
    [
      "L",
      "水が広がる回し方だけで解けた",
      "端と隣を読み、水を追う: 余分が2周以内",
      "打ち切りまでに解けた",
      "解けた回の余分な周",
      "輪・閉じた形も読み、水を追う: 2周以内",
      "打ち切りまでに解けた",
      "解けた回の余分な周",
      "輪・閉じた形まで読んで当てる: 戻した回数",
      "戻さず解けた",
      "向け直すパイプ",
      "2段先まで読んで当てる: 戻した回数",
      "戻さず解けた",
    ],
    [...problemsByLevel].map(([id, problems]) => {
      const attempts = problems
        .slice(0, problemsPerLevel)
        .flatMap(({ pooled, analysis }) =>
          Array.from({ length: naiveAttemptCount }, (_, attempt) => {
            const { board } = pooled.problem;
            const { answer } = analysis.trace;
            const random = createProblemSeededRandom(
              `pipe-puzzle-naive:${pooled.identity.seed}:${attempt}`,
            );
            const play = { board, answer, random };
            return {
              widened: playPipePuzzleByWideningWater(play),
              chasedLaps: playPipePuzzleByChasingWater(play, false),
              shapeChasedLaps: playPipePuzzleByChasingWater(play, true),
              guessing: playPipePuzzleByGuessing(play, false),
              readingAhead: playPipePuzzleByGuessing(play, true),
            };
          }),
        );
      function toPercent(
        isMatched: (attempt: (typeof attempts)[number]) => boolean,
      ): string {
        return formatPercent(
          attempts.filter(isMatched).length,
          attempts.length,
        );
      }
      return [
        id,
        toPercent(({ widened }) => widened),
        toPercent(({ chasedLaps }) => chasedLaps !== null && chasedLaps <= 2),
        toPercent(({ chasedLaps }) => chasedLaps !== null),
        describeDistribution(
          attempts.flatMap(({ chasedLaps }) => chasedLaps ?? []),
        ),
        toPercent(
          ({ shapeChasedLaps }) =>
            shapeChasedLaps !== null && shapeChasedLaps <= 2,
        ),
        toPercent(({ shapeChasedLaps }) => shapeChasedLaps !== null),
        describeDistribution(
          attempts.flatMap(({ shapeChasedLaps }) => shapeChasedLaps ?? []),
        ),
        describeDistribution(
          attempts.map(({ guessing }) => guessing.undoCount),
        ),
        toPercent(({ guessing }) => guessing.undoCount === 0),
        describeDistribution(
          attempts.map(({ guessing }) => guessing.redirectedPipeCount),
        ),
        describeDistribution(
          attempts.map(({ readingAhead }) => readingAhead.undoCount),
        ),
        toPercent(({ readingAhead }) => readingAhead.undoCount === 0),
      ];
    }),
  );
}

function verifyRegeneration(
  problemsByLevel: ProblemsByLevel,
  problemsPerLevel: number,
  failures: string[],
): void {
  const startedAt = performance.now();
  const problems = [...problemsByLevel.values()].flatMap((sameLevel) =>
    sameLevel.slice(0, problemsPerLevel),
  );
  const different = problems.filter(({ pooled }) => {
    const regenerated = generatePipePuzzleProblem(pooled.identity);
    return (
      regenerated.status !== "generated" ||
      JSON.stringify(regenerated.problem) !== JSON.stringify(pooled.problem)
    );
  });
  failures.push(
    ...different.map(
      ({ label }) => `${label}: identity から同じ問題が作れない`,
    ),
  );
  console.log(
    `\nidentity から作り直した ${problems.length} 問のうち、ちがう問題 ${different.length}（A2。${((performance.now() - startedAt) / 1000).toFixed(0)} 秒）`,
  );
}

function verifyPool(): void {
  const startedAt = performance.now();
  // 書き方の誤りは、時間のかかる確かめの前に止める。
  const regenerateCount = options.has("regenerate")
    ? options.readPositiveInteger("regenerate", 1)
    : null;
  const naiveCount = options.has("naive")
    ? options.readPositiveInteger("naive", 1)
    : null;
  const failures: string[] = [];
  const problemsByLevel: ProblemsByLevel = new Map(
    difficultyLevels.map(({ id }) => [
      id,
      listPipePuzzlePoolEntries(id).flatMap(
        (entry) => verifyEntry(id, entry, failures) ?? [],
      ),
    ]),
  );
  const problemIds = [...problemsByLevel.values()]
    .flat()
    .map(({ pooled }) => createProblemId(pooled.identity));
  if (new Set(problemIds).size !== problemIds.length) {
    failures.push("問題 ID の重なる問題がある");
  }
  verifyQuotas(problemsByLevel, failures);
  printMeasures(problemsByLevel);
  printReversals(problemsByLevel);
  printCorrelations(problemsByLevel);
  printReadingKinds(problemsByLevel);
  verifyTrialSequences(problemsByLevel, failures);
  printStalls(problemsByLevel);
  printEveryExclusion(problemsByLevel);
  printZukanFeatures(problemsByLevel);
  verifyArrangement(problemsByLevel, failures);
  verifySimilarity(problemsByLevel, failures);

  const json = readFileSync(outputPath);
  console.log(
    `\n問題集: ${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト（E4）`,
  );
  const selectionTimes = difficultyLevels.flatMap(({ id }) =>
    listPipePuzzlePoolProblemIds(id).map((problemId) => {
      const selectedAt = performance.now();
      selectPipePuzzleProblemById(id, problemId);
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
    printNaivePlays(problemsByLevel, naiveCount);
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

if (isWorkerProcess()) {
  await workers.serve();
} else if (options.has("verify")) {
  verifyPool();
} else {
  await generatePool();
}
