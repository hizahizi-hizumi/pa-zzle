import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import {
  assessTsumeReversiDifficulty,
  type TsumeReversiDifficulty,
} from "@/games/tsume-reversi/difficulty";
import {
  analyzeTsumeReversiDifficulty,
  type TsumeReversiDifficultyFeatures,
} from "@/games/tsume-reversi/problem/difficulty-analysis";
import {
  arrangeTsumeReversiPool,
  describeTsumeReversiProblem,
  getTsumeReversiPoolQuota,
  getTsumeReversiSimilarity,
  pickTsumeReversiPool,
  TSUME_REVERSI_SHUFFLED_BLOCK_LENGTH,
  type TsumeReversiPoolCandidate,
  type TsumeReversiProblemShape,
} from "@/games/tsume-reversi/problem/generation/pool-rules";
import { playTsumeReversiGame } from "@/games/tsume-reversi/problem/generation/self-play";
import { measureTsumeReversiSolvingWork } from "@/games/tsume-reversi/problem/generation/solving-work";
import { listTsumeReversiOrientations } from "@/games/tsume-reversi/problem/generation/symmetry";
import {
  listTsumeReversiCandidates,
  type TsumeReversiCandidate,
} from "@/games/tsume-reversi/problem/generator";
import { TSUME_REVERSI_GENERATOR_VERSION } from "@/games/tsume-reversi/problem/problem";
import {
  listTsumeReversiPoolEntries,
  type TsumeReversiProblemPool,
  type TsumeReversiProblemPoolEntry,
  toTsumeReversiPoolIdentity,
} from "@/games/tsume-reversi/problem/problem-pool";
import { selectTsumeReversiProblemById } from "@/games/tsume-reversi/problem-selection";
import {
  formatTsumeReversiBoard,
  parseTsumeReversiBoard,
} from "@/games/tsume-reversi/puzzle/board-notation";
import { countOccurrences } from "../toolkit/counts";
import { appendJsonLines, resumeJsonLines } from "../toolkit/jsonl";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import {
  correlateEnoughRanks,
  interpolatedQuantile,
  sortAscending,
} from "../toolkit/statistics";
import { defineWorkers, isWorkerProcess } from "../toolkit/workers";

const defaultPerLevel = 500;
const defaultGameCount = 900_000;
/** 1つの仕事で作る対局の数。 */
const gamesPerBlock = 500;
/** 途中経過を書き足すまでに、ワーカー1つに渡す仕事の数。 */
const blocksPerWorker = 20;

const usage = `Usage: bun run --cwd problem-pools generate tsume-reversi [options]

乱数で打った対局を番号の順に作り、終盤の黒番の盤のレベルを調べる。レベル5から1の順に、対局の番号の小さい方から採る。
1つの対局から採るのは1問だけで、全レベルの採った問題と、盤が近いか手順が同じ候補は除く。

Options:
  --per-level <n>    レベルごとの問題数 (default: ${defaultPerLevel})
  --games <n>        作る対局の数 (default: ${defaultGameCount})
  --jobs <n>         並列ワーカー数 (default: 4)
  --cache-dir <d>    調べた対局の結果を <d> に書き足し、あれば読んで続きから作る（判定のコードを変えたら消す）
  --verify           生成せず、同梱の問題集の全問を、対局を打ち直し、裏返した盤から解き直して確かめ、似た問題と配分を数え直し、
                     分布・代表の問題・JSON の大きさ・選択時間を出す`;

const options = readToolOptions(usage, {
  values: ["per-level", "games", "jobs", "cache-dir"],
  flags: ["verify"],
});

const outputPath = new URL(
  "../../frontend/src/games/tsume-reversi/problem/problem-pool.json",
  import.meta.url,
);

type Hit = {
  difficulty: TsumeReversiDifficulty;
  gameIndex: number;
  encodedBoard: string;
  forcesReply: boolean;
};

type ScannedBlock = {
  block: number;
  gameCount: number;
  hits: Hit[];
  /** 調べた盤の結果ごとの数。 */
  outcomeCounts: Record<string, number>;
};

function getOutcome(candidate: TsumeReversiCandidate): string {
  return candidate.status === "accepted"
    ? `L${candidate.difficulty}`
    : candidate.reason;
}

function scanBlock({
  block,
  gameCount,
}: {
  block: number;
  gameCount: number;
}): ScannedBlock {
  const firstGame = block * gamesPerBlock;
  const results = Array.from({ length: gameCount }, (_, order) =>
    listTsumeReversiCandidates(firstGame + order).map((candidate) => ({
      gameIndex: firstGame + order,
      candidate,
    })),
  ).flat();
  return {
    block,
    gameCount,
    hits: results.flatMap(({ gameIndex, candidate }) =>
      candidate.status === "accepted"
        ? [
            {
              difficulty: candidate.difficulty,
              gameIndex,
              encodedBoard: formatTsumeReversiBoard(candidate.board),
              forcesReply: candidate.features.forcedReplyCount > 0,
            },
          ]
        : [],
    ),
    outcomeCounts: Object.fromEntries(
      countOccurrences(results.map(({ candidate }) => getOutcome(candidate))),
    ),
  };
}

type PoolProblem = {
  difficulty: TsumeReversiDifficulty;
  entry: TsumeReversiProblemPoolEntry;
};

type VerifiedProblem = PoolProblem & {
  features: TsumeReversiDifficultyFeatures;
};

/** 生成が見た向きの盤を使わず、裏返した盤で読み直す。 */
function verifyEntry({ difficulty, entry }: PoolProblem): {
  failures: string[];
  problem: VerifiedProblem | null;
} {
  const [gameIndex, encodedBoard, ...recordedWork] = entry;
  const label = `L${difficulty} ${encodedBoard}`;
  const board = parseTsumeReversiBoard(encodedBoard);
  const orientations = listTsumeReversiOrientations(board).slice(1);
  const assessments = orientations.map((initialBoard) =>
    assessTsumeReversiDifficulty(
      analyzeTsumeReversiDifficulty({ initialBoard }),
    ),
  );
  const classified = assessments.flatMap((assessment) =>
    assessment.status === "classified" ? [assessment] : [],
  );
  const failures = [
    classified.length !== assessments.length &&
      `${label}: 向きによって、難易度が決まらない`,
    classified.some((assessment) => assessment.difficulty !== difficulty) &&
      `${label}: レベルが ${classified.map((assessment) => assessment.difficulty)}`,
    orientations.some((initialBoard) => {
      const { blackTurnCount, whiteReplyCount, readMoveCount } =
        measureTsumeReversiSolvingWork(initialBoard);
      return (
        recordedWork.join() !==
        [blackTurnCount, whiteReplyCount, readMoveCount].join()
      );
    }) && `${label}: 基準時間を決める量が違う`,
    !playTsumeReversiGame(gameIndex).some(
      (played) => formatTsumeReversiBoard(played) === encodedBoard,
    ) && `${label}: 対局 ${gameIndex} に現れない`,
  ].filter((failure) => failure !== false);
  const features = classified[0]?.features;
  return {
    failures,
    problem: features ? { difficulty, entry, features } : null,
  };
}

const workers = defineWorkers(import.meta.url, { scanBlock, verifyEntry });

function describeCounts(counts: Iterable<[string, number]>): string {
  return Array.from(counts, ([key, count]) => `${key} ${count}`).join("、");
}

async function scanGames(gameCount: number): Promise<ScannedBlock[]> {
  const jobCount = options.readPositiveInteger("jobs", 4);
  const cacheDirectory = options.read("cache-dir");
  const cachePath =
    cacheDirectory === undefined ? null : `${cacheDirectory}/blocks.jsonl`;
  if (cacheDirectory !== undefined) {
    mkdirSync(cacheDirectory, { recursive: true });
  }
  const scanned = new Map(
    (cachePath === null ? [] : resumeJsonLines<ScannedBlock>(cachePath)).map(
      (result) => [result.block, result],
    ),
  );
  const jobs = Array.from(
    { length: Math.ceil(gameCount / gamesPerBlock) },
    (_, block) => ({
      block,
      gameCount: Math.min(gamesPerBlock, gameCount - block * gamesPerBlock),
    }),
  );
  // 前の回の最後の仕事は、対局の数が少ないことがある。
  const missing = jobs.filter(
    ({ block, gameCount: expected }) =>
      scanned.get(block)?.gameCount !== expected,
  );
  const batchLength = jobCount * blocksPerWorker;
  for (let start = 0; start < missing.length; start += batchLength) {
    const results = await workers.runInProcesses(
      "scanBlock",
      missing.slice(start, start + batchLength),
      jobCount,
    );
    for (const result of results) scanned.set(result.block, result);
    if (cachePath !== null) appendJsonLines(cachePath, results);
  }
  return jobs.map(({ block }) => scanned.get(block)!);
}

async function generatePool(): Promise<void> {
  const startedAt = performance.now();
  const perLevel = options.readPositiveInteger("per-level", defaultPerLevel);
  const gameCount = options.readPositiveInteger("games", defaultGameCount);
  const blocks = await scanGames(gameCount);

  const outcomeCounts = new Map<string, number>();
  for (const block of blocks) {
    for (const [outcome, count] of Object.entries(block.outcomeCounts)) {
      outcomeCounts.set(outcome, (outcomeCounts.get(outcome) ?? 0) + count);
    }
  }
  console.log(
    `## 収率（E1・A1）\n${gameCount} 局の終盤の盤: ${describeCounts(outcomeCounts)}`,
  );

  type Candidate = TsumeReversiPoolCandidate & { hit: Hit };
  const hits = blocks.flatMap((block) => block.hits);
  function listCandidates(difficulty: TsumeReversiDifficulty): Candidate[] {
    return hits
      .filter((hit) => hit.difficulty === difficulty)
      .map((hit) => ({
        gameIndex: hit.gameIndex,
        board: parseTsumeReversiBoard(hit.encodedBoard),
        forcesReply: hit.forcesReply,
        hit,
      }));
  }
  const { levels: picked, dropped } = pickTsumeReversiPool<Candidate>(
    {
      "1": listCandidates("1"),
      "2": listCandidates("2"),
      "3": listCandidates("3"),
      "4": listCandidates("4"),
      "5": listCandidates("5"),
    },
    {
      "1": getTsumeReversiPoolQuota("1", perLevel),
      "2": getTsumeReversiPoolQuota("2", perLevel),
      "3": getTsumeReversiPoolQuota("3", perLevel),
      "4": getTsumeReversiPoolQuota("4", perLevel),
      "5": getTsumeReversiPoolQuota("5", perLevel),
    },
  );

  console.log("\n## 採った問題");
  for (const { id } of difficultyLevels) {
    const lastGame = Math.max(...picked[id].map(({ gameIndex }) => gameIndex));
    const reasons = countOccurrences(
      dropped
        .filter(({ difficulty }) => difficulty === id)
        .map(({ reason, against }) => `${reason}(L${against})`),
    );
    console.log(
      `L${id}: ${picked[id].length} 問、最後の対局 ${lastGame}、除いた候補 ${describeCounts(reasons) || "無し"}`,
    );
  }
  const shortLevels = difficultyLevels.filter(
    ({ id }) => picked[id].length < perLevel,
  );
  if (shortLevels.length > 0) {
    throw new Error(
      `${shortLevels.map(({ label }) => label).join("・")} が ${perLevel} 問に届かない。--games を増やす`,
    );
  }

  function createLevel(
    difficulty: TsumeReversiDifficulty,
  ): TsumeReversiProblemPoolEntry[] {
    return arrangeTsumeReversiPool(difficulty, picked[difficulty]).map(
      ({ hit: { gameIndex, encodedBoard }, board }) => {
        const workload = measureTsumeReversiSolvingWork(board);
        return [
          gameIndex,
          encodedBoard,
          workload.blackTurnCount,
          workload.whiteReplyCount,
          workload.readMoveCount,
        ];
      },
    );
  }
  const levels: TsumeReversiProblemPool["levels"] = {
    "1": createLevel("1"),
    "2": createLevel("2"),
    "3": createLevel("3"),
    "4": createLevel("4"),
    "5": createLevel("5"),
  };
  writeFileSync(
    outputPath,
    formatPoolJson(
      { generatorVersion: TSUME_REVERSI_GENERATOR_VERSION },
      levels,
    ),
  );
  console.log(
    `\n作った時間 ${((performance.now() - startedAt) / 1000).toFixed(0)}秒`,
  );
}

function getQuantile(values: readonly number[], ratio: number): number {
  return interpolatedQuantile(sortAscending(values), ratio);
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const [low, middle, high, minimum, maximum] = [0.1, 0.5, 0.9, 0, 1].map(
    (ratio) => Number(getQuantile(values, ratio).toFixed(3)),
  );
  return `${low}/${middle}/${high} (${minimum}〜${maximum})`;
}

function countWhites({ entry }: VerifiedProblem): number {
  return entry[1].replaceAll(/[^W]/g, "").length;
}

/** 表に出す量。 */
const measures = {
  読み: ({ features }) => features.readingDepths.standard,
  白が必ず打つ: ({ features }) => features.forcedReplyCount,
  白が選べる: ({ features }) => features.forcedChoiceCount,
  答えが変わる: ({ features }) => features.answerSplitCount,
  まぐれ: ({ features }) => features.randomClearRate,
  多く返す: ({ features }) => features.mostFlipsClearRate,
  読む局面: ({ features }) => features.readPositionCount,
  手数: ({ features }) => features.blackTurnCount,
  頭の中で打つ手: ({ entry }) => entry[4],
  空き: ({ features }) => features.emptyCellCount,
  白い石: countWhites,
  始めに置ける所: ({ features }) => features.firstMoveCount,
  そのうち正しい手: ({ features }) => features.rightFirstMoveCount,
} as const satisfies Record<string, (problem: VerifiedProblem) => number>;

type MeasureName = keyof typeof measures;

const measureNames = Object.keys(measures) as MeasureName[];

function printMeasureTable(
  problems: readonly VerifiedProblem[],
  labelOf: (problem: VerifiedProblem) => string,
  names: readonly MeasureName[] = measureNames,
): void {
  const groups = [...Map.groupBy(problems, labelOf)].sort(([left], [right]) =>
    left.localeCompare(right, "en", { numeric: true }),
  );
  console.log(`| | 件数 | ${names.join(" | ")} |`);
  console.log(`|---|---|${names.map(() => "---").join("|")}|`);
  for (const [label, group] of groups) {
    const cells = names.map((name) =>
      describeDistribution(group.map((problem) => measures[name](problem))),
    );
    console.log(`| ${label} | ${group.length} | ${cells.join(" | ")} |`);
  }
}

function printCorrelations(problems: readonly VerifiedProblem[]): void {
  const pairs = [
    ["読み", "手数"],
    ["読み", "白が必ず打つ"],
    ["読む局面", "手数"],
    ["読む局面", "白い石"],
    ["まぐれ", "手数"],
  ] as const;
  const groups = [
    ["全体", problems] as const,
    ...difficultyLevels.map(
      ({ id }) =>
        [
          `L${id}`,
          problems.filter(({ difficulty }) => difficulty === id),
        ] as const,
    ),
  ];
  for (const [label, group] of groups) {
    const cells = pairs.map(([left, right]) => {
      const correlation = correlateEnoughRanks(
        group.map(measures[left]),
        group.map(measures[right]),
      );
      return `${left}と${right} ${correlation?.toFixed(2) ?? "-"}`;
    });
    console.log(`- ${label}: ${cells.join("、")}`);
  }
  const levelCorrelations = (["手数", "空き", "読む局面"] as const).map(
    (name) =>
      `${name} ${correlateEnoughRanks(
        problems.map(({ difficulty }) => Number(difficulty)),
        problems.map(measures[name]),
      )?.toFixed(2)}`,
  );
  console.log(`- レベルと: ${levelCorrelations.join("、")}`);
}

/** 代表を選ぶときに、中央値からの近さを見る量。 */
const typicalMeasureNames = [
  "読み",
  "白が必ず打つ",
  "読む局面",
  "手数",
  "空き",
] as const satisfies readonly MeasureName[];

function listTypicalFirst(
  problems: readonly VerifiedProblem[],
): VerifiedProblem[] {
  const scales = typicalMeasureNames.map((name) => {
    const values = problems.map(measures[name]);
    return {
      name,
      median: getQuantile(values, 0.5),
      spread: getQuantile(values, 0.9) - getQuantile(values, 0.1) || 1,
    };
  });
  function getDistance(problem: VerifiedProblem): number {
    return scales.reduce(
      (sum, { name, median, spread }) =>
        sum + Math.abs(measures[name](problem) - median) / spread,
      0,
    );
  }
  return problems.toSorted(
    (left, right) => getDistance(left) - getDistance(right),
  );
}

function describeProblem(problem: VerifiedProblem): string {
  const { entry } = problem;
  const problemId = createProblemId(toTsumeReversiPoolIdentity(entry));
  const facts = measureNames
    .map((name) => `${name} ${Number(measures[name](problem).toFixed(3))}`)
    .join("、");
  return `/puzzles/tsume-reversi/play/${problemId}\n    ${entry[1]}\n    ${facts}`;
}

function printNotableProblems(problems: readonly VerifiedProblem[]): void {
  console.log(
    "\n## 代表・端の問題（弱い・強いは、読む局面の数。空き8・空き10は、空きの数をそろえた中の代表）",
  );
  for (const { id } of difficultyLevels) {
    const level = problems.filter(({ difficulty }) => difficulty === id);
    const byReading = level.toSorted(
      (left, right) => measures.読む局面(left) - measures.読む局面(right),
    );
    function findTypicalWithEmptyCells(emptyCellCount: number) {
      return listTypicalFirst(
        level.filter(
          ({ features }) => features.emptyCellCount === emptyCellCount,
        ),
      )[0];
    }
    const notable = [
      ["弱い", byReading.at(0)],
      ["代表", listTypicalFirst(level)[0]],
      ["強い", byReading.at(-1)],
      ["空き8", findTypicalWithEmptyCells(8)],
      ["空き10", findTypicalWithEmptyCells(10)],
    ] as const;
    for (const [label, problem] of notable) {
      if (problem !== undefined) {
        console.log(`- L${id} ${label}: ${describeProblem(problem)}`);
      }
    }
  }
}

/** 打つ順を、黒と白の並びだけにしたもの。 */
function getTurnPattern({ turnLine }: TsumeReversiProblemShape): string {
  return turnLine.map((turn) => (turn > 0 ? "黒" : "白")).join("");
}

function printMonotony(
  problems: readonly VerifiedProblem[],
  shapes: readonly { shape: TsumeReversiProblemShape }[],
): void {
  for (const { id } of difficultyLevels) {
    const level = problems.flatMap((problem, index) =>
      problem.difficulty === id
        ? [{ problem, pattern: getTurnPattern(shapes[index]!.shape) }]
        : [],
    );
    const allRightCount = level.filter(
      ({ problem: { features } }) =>
        features.firstMoveCount === features.rightFirstMoveCount,
    ).length;
    const patterns = countOccurrences(
      level.map(({ pattern }) => pattern),
    ).toSorted(([, left], [, right]) => right - left);
    const [commonest, commonestCount] = patterns[0] ?? ["", 0];
    console.log(
      `- L${id}: 始めに置ける所が全部正しい ${allRightCount} 問、打つ順の型 ${patterns.length} 種（いちばん多い ${commonest} ${commonestCount} 問）`,
    );
  }
}

/** 採るときの途中結果を使わず、全問の組から数え直す。 */
function listSupplyFailures(problems: readonly VerifiedProblem[]): string[] {
  const shapes = problems.map((problem) => ({
    label: `L${problem.difficulty} ${problem.entry[1]}`,
    shape: describeTsumeReversiProblem(
      parseTsumeReversiBoard(problem.entry[1]),
    ),
  })) satisfies { label: string; shape: TsumeReversiProblemShape }[];
  const similarPairs = shapes.flatMap(({ label, shape }, index) =>
    shapes.slice(0, index).flatMap((other) => {
      const reason = getTsumeReversiSimilarity(shape, other.shape);
      return reason === null ? [] : [`${label} と ${other.label}: ${reason}`];
    }),
  );
  printMonotony(problems, shapes);
  const games = new Set(problems.map(({ entry }) => entry[0]));
  const shareFailures = difficultyLevels.flatMap(({ id }) => {
    const level = problems.filter(({ difficulty }) => difficulty === id);
    const forced = level.map(({ features }) => features.forcedReplyCount > 0);
    const { forced: expected } = getTsumeReversiPoolQuota(id, level.length);
    const actual = forced.filter(Boolean).length;
    const blockShares = Array.from(
      {
        length: Math.ceil(level.length / TSUME_REVERSI_SHUFFLED_BLOCK_LENGTH),
      },
      (_, block) =>
        forced
          .slice(
            block * TSUME_REVERSI_SHUFFLED_BLOCK_LENGTH,
            (block + 1) * TSUME_REVERSI_SHUFFLED_BLOCK_LENGTH,
          )
          .filter(Boolean).length,
    );
    console.log(
      `- L${id}: ${level.length} 問、白が必ず打つ ${actual} 問、${TSUME_REVERSI_SHUFFLED_BLOCK_LENGTH} 問ごとの数 ${Math.min(...blockShares)}〜${Math.max(...blockShares)}`,
    );
    return actual === expected
      ? []
      : [`L${id}: 白が必ず打つ問題が ${actual} 問で、${expected} 問と違う`];
  });
  return [
    ...similarPairs,
    ...(games.size === problems.length
      ? []
      : ["同じ対局から2問以上採っている"]),
    ...shareFailures,
  ];
}

async function verifyPool(): Promise<void> {
  const startedAt = performance.now();
  const jobs = difficultyLevels.flatMap(({ id }) =>
    listTsumeReversiPoolEntries(id).map((entry) => ({ difficulty: id, entry })),
  );
  const results = await workers.runInProcesses(
    "verifyEntry",
    jobs,
    options.readPositiveInteger("jobs", 4),
  );
  const problems = results.flatMap(({ problem }) => problem ?? []);
  const problemIds = jobs.map(({ entry }) =>
    createProblemId(toTsumeReversiPoolIdentity(entry)),
  );

  console.log("## 配分と並び（E2・E3）");
  const failures = [
    ...results.flatMap((result) => result.failures),
    ...listSupplyFailures(problems),
    ...(new Set(problemIds).size === problemIds.length
      ? []
      : ["同じ問題 ID が2つ以上ある"]),
  ];
  console.log("\n## 特徴（10/50/90 と最小〜最大。B1・B3・C1・C3）");
  printMeasureTable(problems, ({ difficulty }) => `L${difficulty}`);
  console.log("\n## 手数をそろえたレベルの分かれ方（A5・B2）");
  const matchedMeasures = ["読み", "読む局面", "白が必ず打つ", "空き"] as const;
  printMeasureTable(
    problems,
    ({ difficulty, features }) =>
      `手数${features.blackTurnCount} L${difficulty}`,
    matchedMeasures,
  );
  console.log("\n## 空きをそろえたレベルの分かれ方（B2・C2）");
  printMeasureTable(
    problems,
    ({ difficulty, features }) =>
      `空き${features.emptyCellCount} L${difficulty}`,
    ["読み", "読む局面", "白が必ず打つ", "手数"],
  );
  console.log("\n## 順位相関（A5・B2・B4）");
  printCorrelations(problems);
  printNotableProblems(problems);

  const json = readFileSync(outputPath);
  console.log(
    `\n問題集: ${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト（E4）`,
  );
  const selectionTimes = jobs.map(({ difficulty }, index) => {
    const selectedAt = performance.now();
    selectTsumeReversiProblemById(difficulty, problemIds[index]!);
    return performance.now() - selectedAt;
  });
  console.log(`選んで復元する時間: ${describeDistribution(selectionTimes)} ms`);
  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log(
    `--verify: ${jobs.length} 問、不一致 0 件（${((performance.now() - startedAt) / 1000).toFixed(0)}秒）`,
  );
}

if (isWorkerProcess()) {
  await workers.serve();
} else if (options.has("verify")) {
  await verifyPool();
} else {
  await generatePool();
}
