import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels, isInNumericRange } from "@/games/difficulty";
import {
  assessPegSolitaireDifficulty,
  type PegSolitaireDifficulty,
  pegSolitaireLevelCombinations,
} from "@/games/peg-solitaire/difficulty";
import {
  analyzePegPosition,
  type PegSolitaireDifficultyFeatures,
} from "@/games/peg-solitaire/problem/difficulty-analysis";
import { recountPegSolitaireFeatures } from "@/games/peg-solitaire/problem/generation/feature-recount";
import { countNaturalPlayRetractions } from "@/games/peg-solitaire/problem/generation/natural-play";
import {
  type PegPosition,
  readPegPosition,
  toPegSolitairePegs,
} from "@/games/peg-solitaire/problem/generation/peg-position";
import {
  arrangePegSolitairePool,
  countSameCrux,
  createPegSolitairePoolCandidate,
  findPegSolitaireSimilarity,
  orientPegSolitairePoolPosition,
  PEG_SOLITAIRE_SAME_CRUX_GAP,
  type PegSolitairePoolCandidate,
  pegSolitairePoolPlans,
  pickPegSolitairePool,
} from "@/games/peg-solitaire/problem/generation/pool-rules";
import {
  createPositionReader,
  type PositionReader,
} from "@/games/peg-solitaire/problem/generation/position-reader";
import {
  createRescuePlayer,
  type RescuePlanId,
} from "@/games/peg-solitaire/problem/generation/rescue-play";
import type { PegFigure } from "@/games/peg-solitaire/problem/generation/symmetry";
import {
  drawPegSolitaireCandidate,
  listPegSolitaireCandidates,
  MAXIMUM_LISTED_PEG_COUNT,
} from "@/games/peg-solitaire/problem/generator";
import { PEG_SOLITAIRE_GENERATOR_VERSION } from "@/games/peg-solitaire/problem/problem";
import {
  decodePegSolitairePegs,
  encodePegSolitairePegs,
  type PegSolitaireProblemPool,
  type PegSolitaireProblemPoolEntry,
  toPegSolitairePooledProblem,
} from "@/games/peg-solitaire/problem/problem-pool";
import { selectPegSolitaireProblemById } from "@/games/peg-solitaire/problem-selection";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";
import { createProblemSeededRandom } from "@/games/problem-seed";
import { countOccurrences } from "../toolkit/counts";
import { appendJsonLines, resumeJsonLines } from "../toolkit/jsonl";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import {
  correlateRanks,
  lowerQuantile,
  sortAscending,
} from "../toolkit/statistics";
import { defineWorkers, drainQueue, isWorkerProcess } from "../toolkit/workers";

const positionsPerBlock = 1000;

/** 分けて調べる候補の数の上限。全部のレベルがそろえば、そこまで見ずに止める。 */
const examinedCounts: Readonly<Record<number, number>> = {
  11: 500_000,
  12: 3_000_000,
  13: 2_000_000,
};
/** 足りないレベルが出るまでに、ペグの数ごとに始めに分ける塊の数。 */
const firstBlockCount = 4;

/** 最終レビューに出す、レベルごとの問題の数。 */
const reviewProblemCount = 10;

const usage = `Usage: bun run --cwd problem-pools generate peg-solitaire [options]

1つにできる並びを、種で決まる順に分けて、レベルごとに採る。ペグの数を順に回り、同じレベルの問題と似ているか、同じ山場の問題が
多すぎるか、下のレベルの問題と同じ形の候補は除く。全部のレベルがそろうまで、足りないペグの数の候補だけを分け足す。

Options:
  --count <n>        1レベルあたりの問題の数 (default: レベルごとに決めた全問の数)
  --output <path>    書き出し先 (default: 同梱の問題集)
  --review <path>    候補から作らず、<path> の問題集の各レベルを軽い順に並べて${reviewProblemCount}等分し、それぞれの真ん中の1問を抜き出す
  --jobs <n>         並列ワーカー数 (default: 4)
  --cache-dir <d>    分けた結果を <d> へ書き足し、あれば続きから作る。分け方を変えたら、別の <d> にする
  --deadline <s>     この秒数を過ぎたら新しい候補を分けず、分けた所までを残して終える（終わっていなければ終了コード 3）
  --verify           生成せず、問題集の全問を、盤だけから別の手順で数え直してレベルと読む量を確かめ、似た問題・同じ山場・並びを
                     全部の組から数え直し、分布・素朴な解き方・代表の問題・大きさ・選ぶ時間を出す
  --pool <path>      --verify で確かめる問題集 (default: 同梱の問題集)`;

const options = readToolOptions(usage, {
  values: [
    "count",
    "output",
    "review",
    "jobs",
    "cache-dir",
    "deadline",
    "pool",
  ],
  flags: ["verify"],
});

const bundledPoolPath = fileURLToPath(
  new URL(
    "../../frontend/src/games/peg-solitaire/problem/problem-pool.json",
    import.meta.url,
  ),
);

function readPool(poolPath: string): PegSolitaireProblemPool {
  return JSON.parse(readFileSync(poolPath, "utf8"));
}

function writePool(levels: PegSolitaireProblemPool["levels"]): void {
  writeFileSync(
    options.read("output") ?? bundledPoolPath,
    formatPoolJson(
      { generatorVersion: PEG_SOLITAIRE_GENERATOR_VERSION },
      levels,
    ),
  );
}

function getProblemCount(difficulty: PegSolitaireDifficulty): number {
  return options.readPositiveInteger(
    "count",
    pegSolitairePoolPlans[difficulty].problemCount,
  );
}

/** レベルに当たった候補。 */
type Match = {
  position: PegPosition;
  difficulty: PegSolitaireDifficulty;
  readingDepth: number;
  trapCount: number;
  readPositionCount: number;
};

type Block = { pegCount: number; blockIndex: number };

/** `outcomes` は、レベル、提供しない、評価できない、などの分け方ごとの数。 */
type ClassifiedBlock = Block & {
  matches: Match[];
  outcomes: [string, number][];
};

const blockReader = createPositionReader();

/** ペグが多い塊は、並びを渡さず、ワーカーが番号から引く。 */
type BlockJob = Block & { positions: readonly PegPosition[] | null };

function drawBlock({ pegCount, blockIndex }: Block): PegPosition[] {
  return Array.from({ length: positionsPerBlock }, (_, index) =>
    drawPegSolitaireCandidate(pegCount, blockIndex * positionsPerBlock + index),
  );
}

function classifyBlock({ positions, ...block }: BlockJob): ClassifiedBlock {
  const assessments = (positions ?? drawBlock(block)).map((position) => {
    const assessment = assessPegSolitaireDifficulty(
      analyzePegPosition(blockReader, position),
    );
    blockReader.forgetIfFull();
    return { position, assessment };
  });
  return {
    ...block,
    matches: assessments.flatMap(({ position, assessment }) =>
      assessment.status === "classified"
        ? [
            {
              position,
              difficulty: assessment.difficulty,
              readingDepth: assessment.features.readingDepth,
              trapCount: assessment.features.trapCount,
              readPositionCount: assessment.features.readPositionCount,
            },
          ]
        : [],
    ),
    outcomes: countOccurrences(
      assessments.map(({ assessment }) =>
        assessment.status === "classified"
          ? `L${assessment.difficulty}`
          : assessment.status,
      ),
    ),
  };
}

/** 1問ぶんの、盤だけからの確かめ直しと、分布に出す量。 */
type VerifiedProblem = {
  difficulty: PegSolitaireDifficulty;
  encodedPegs: string;
  features: PegSolitaireDifficultyFeatures;
  /** 取り消さずに1つにできる割合。`playStyles` の順。 */
  clearRatios: number[];
  /** 助けにくいペグを助けに行く人が、取り消さずに1つにできる割合。`rescueStyles` の順。 */
  rescueClearRatios: number[];
  /** 読んで残った自然な手で跳んでは戻す人が取り消す手の数。`retractionReadingDepths` の順。 */
  retractionCounts: number[][];
  /** かたまりが届き合わないことに気づかない人の、読みの深さ。 */
  stuckReadingDepth: number | null;
  /** 近い仲間に寄せる人の、読みの深さ。 */
  nearestReadingDepth: number | null;
  /** 間違いの手を跳んだ後、どのペグも跳べなくなるまでに続く跳びの、最も多い回数。 */
  jumpCountAfterTrap: number;
};

const playStyles = [
  { label: "でたらめに跳ぶ", styleId: null, depth: 0 },
  { label: "自然な手。読まない", styleId: "natural", depth: 0 },
  { label: "自然な手。1手先まで読む", styleId: "natural", depth: 1 },
  { label: "自然な手。2手先", styleId: "natural", depth: 2 },
  { label: "自然な手。3手先", styleId: "natural", depth: 3 },
  { label: "自然な手。4手先", styleId: "natural", depth: 4 },
  { label: "自然な手。5手先", styleId: "natural", depth: 5 },
  { label: "自然な手。6手先", styleId: "natural", depth: 6 },
  { label: "3手先まで読み、残りからでたらめ", styleId: null, depth: 3 },
  { label: "2手先まで読み、囲む四角を狭くする", styleId: "frame", depth: 2 },
  { label: "1手先まで読み、外側のペグから跳ばす", styleId: "outer", depth: 1 },
  { label: "近い仲間。3手先まで読む", styleId: "nearest", depth: 3 },
  { label: "近い仲間。5手先", styleId: "nearest", depth: 5 },
  { label: "跳べるペグを多く残す。読まない", styleId: "movers", depth: 0 },
  {
    label: "跳べるペグを多く残す。3手先まで読む",
    styleId: "movers",
    depth: 3,
  },
  { label: "跳べるペグを多く残す。5手先", styleId: "movers", depth: 5 },
] as const;

const rescueLabels: Readonly<Record<RescuePlanId, string>> = {
  slowest: "助けるのに最も手数のかかるペグ",
  outermost: "真ん中から最も遠いペグ",
  isolated: "ほかのペグから最も離れたペグ",
};
const rescueStyles = (Object.keys(rescueLabels) as RescuePlanId[]).flatMap(
  (planId) =>
    [0, 3, 5].map((depth) => ({
      label: `${rescueLabels[planId]}を助けに行く。${depth}手先まで読む`,
      planId,
      depth,
    })),
);

const retractionTrialCount = 5;
/** 跳んでは戻す人が、跳ぶ前に読む手数。 */
const retractionReadingDepths = [0, 2, 3, 4, 5] as const;

/** 自然な手で進んで出会う、間違いの手の全部。 */
function listTrapPositions(
  reader: PositionReader,
  start: PegPosition,
  readingDepth: number,
): PegPosition[] {
  const waiting = [start];
  const visited = new Set<PegPosition>();
  const traps: PegPosition[] = [];
  for (
    let position = waiting.pop();
    position !== undefined;
    position = waiting.pop()
  ) {
    if (!visited.has(position)) {
      visited.add(position);
      traps.push(...reader.listTraps(position, readingDepth));
      waiting.push(
        ...reader.listChoices(position, "natural", readingDepth).choices,
      );
    }
  }
  return traps;
}

/** 割合は、足す順で変わる丸めの差を除いて比べる。 */
function areSameFeatures(
  left: PegSolitaireDifficultyFeatures,
  right: PegSolitaireDifficultyFeatures,
): boolean {
  return (Object.keys(left) as (keyof typeof left)[]).every(
    (key) =>
      left[key] === right[key] || Math.abs(left[key] - right[key]) < 1e-12,
  );
}

function verifyEntry({
  difficulty,
  entry: [encodedPegs, readPositionCount],
}: {
  difficulty: PegSolitaireDifficulty;
  entry: PegSolitaireProblemPoolEntry;
}): { failures: string[]; problem: VerifiedProblem | null } {
  const label = `L${difficulty} ${encodedPegs}`;
  const { problem } = toPegSolitairePooledProblem([
    encodedPegs,
    readPositionCount,
  ]);
  const features = recountPegSolitaireFeatures(problem);
  if (features === null) {
    return { failures: [`${label}: 評価できない`], problem: null };
  }
  const assessment = assessPegSolitaireDifficulty({
    status: "analyzed",
    features,
  });
  const position = readPegPosition(problem.initialPegs);
  const reader = createPositionReader();
  const analysis = analyzePegPosition(reader, position);
  const failures = [
    (assessment.status !== "classified" ||
      assessment.difficulty !== difficulty) &&
      `${label}: レベルが違う（${JSON.stringify(features)}）`,
    features.readPositionCount !== readPositionCount &&
      `${label}: 読む量が ${features.readPositionCount}`,
    (analysis.status !== "analyzed" ||
      !areSameFeatures(analysis.features, features)) &&
      `${label}: 生成に使う分析と、数え直しの特徴が違う`,
  ].filter((failure) => failure !== false);
  const stuckReader = createPositionReader({ noticesOnlyWhenStuck: true });
  const rescuePlayer = createRescuePlayer(reader);
  return {
    failures,
    problem: {
      difficulty,
      encodedPegs,
      features,
      clearRatios: playStyles.map(({ styleId, depth }) =>
        reader.measureClearRatio(position, styleId, depth),
      ),
      rescueClearRatios: rescueStyles.map(({ planId, depth }) =>
        rescuePlayer.measureClearRatio(position, planId, depth),
      ),
      retractionCounts: retractionReadingDepths.map((readingDepth) =>
        Array.from({ length: retractionTrialCount }, (_, trial) =>
          countNaturalPlayRetractions(
            reader,
            position,
            readingDepth,
            createProblemSeededRandom(
              `peg-solitaire-play:${encodedPegs}:${trial}`,
            ),
          ),
        ),
      ),
      stuckReadingDepth: stuckReader.measureReadingDepth(position, "natural"),
      nearestReadingDepth: reader.measureReadingDepth(position, "nearest"),
      jumpCountAfterTrap: Math.max(
        0,
        ...listTrapPositions(reader, position, features.readingDepth).map(
          (trap) => stuckReader.getLossDepth(trap)!,
        ),
      ),
    },
  };
}

const workers = defineWorkers(import.meta.url, { classifyBlock, verifyEntry });

/** ペグの数ごとに、候補を見る順に塊へ分け、頼まれた所まで分類して覚えておく。 */
class CandidateClassifier {
  readonly #startedAt: number;
  readonly #listed = listPegSolitaireCandidates(MAXIMUM_LISTED_PEG_COUNT);
  readonly #cachePath: string | undefined;
  readonly #done: Map<string, ClassifiedBlock>;
  /** 採るのに使う塊の数。 */
  readonly #openBlockCounts = new Map<number, number>();

  constructor(startedAt: number) {
    this.#startedAt = startedAt;
    const cacheDirectory = options.read("cache-dir");
    this.#cachePath =
      cacheDirectory &&
      path.join(cacheDirectory, "peg-solitaire-candidates.jsonl");
    this.#done = new Map(
      (this.#cachePath
        ? resumeJsonLines<ClassifiedBlock>(this.#cachePath)
        : []
      ).map((block) => [getBlockKey(block), block]),
    );
  }

  #countAllBlocks(pegCount: number): number {
    const candidateCount = this.#listed.get(pegCount)?.length ?? Infinity;
    return Math.ceil(
      Math.min(candidateCount, examinedCounts[pegCount] ?? Infinity) /
        positionsPerBlock,
    );
  }

  hasMore(pegCount: number): boolean {
    return (
      (this.#openBlockCounts.get(pegCount) ?? 0) <
      this.#countAllBlocks(pegCount)
    );
  }

  listBlocks(pegCount: number): ClassifiedBlock[] {
    return Array.from(
      { length: this.#openBlockCounts.get(pegCount) ?? 0 },
      (_, blockIndex) => this.#done.get(getBlockKey({ pegCount, blockIndex }))!,
    );
  }

  /** 使う塊を、始めの数か、今の1.5倍まで増やす。期限までに分け終わらなければ false。 */
  async classifyMore(pegCounts: Iterable<number>): Promise<boolean> {
    const jobs: BlockJob[] = [];
    for (const pegCount of pegCounts) {
      const openBlockCount = Math.min(
        this.#countAllBlocks(pegCount),
        Math.max(
          firstBlockCount,
          Math.ceil((this.#openBlockCounts.get(pegCount) ?? 0) * 1.5),
        ),
      );
      this.#openBlockCounts.set(pegCount, openBlockCount);
      for (let blockIndex = 0; blockIndex < openBlockCount; blockIndex += 1) {
        if (!this.#done.has(getBlockKey({ pegCount, blockIndex }))) {
          const start = blockIndex * positionsPerBlock;
          jobs.push({
            pegCount,
            blockIndex,
            positions:
              this.#listed
                .get(pegCount)
                ?.slice(start, start + positionsPerBlock) ?? null,
          });
        }
      }
    }
    const deadlineSeconds = options.readPositiveInteger(
      "deadline",
      Number.MAX_SAFE_INTEGER,
    );
    await drainQueue(
      jobs,
      options.readPositiveInteger("jobs", 4),
      async (job) => {
        const [classified] = await workers.runInOneProcess("classifyBlock", [
          job,
        ]);
        if (this.#cachePath) {
          appendJsonLines(this.#cachePath, [classified]);
        }
        this.#done.set(getBlockKey(job), classified!);
      },
      this.#startedAt + deadlineSeconds * 1000,
    );
    return jobs.every((job) => this.#done.has(getBlockKey(job)));
  }
}

function getBlockKey({ pegCount, blockIndex }: Block): string {
  return `${pegCount}:${blockIndex}`;
}

function addUpOutcomes(blocks: readonly ClassifiedBlock[]): string {
  const totals = new Map<string, number>();
  for (const [outcome, count] of blocks.flatMap(({ outcomes }) => outcomes)) {
    totals.set(outcome, (totals.get(outcome) ?? 0) + count);
  }
  return [...totals]
    .sort(([left], [right]) => left.localeCompare(right, "en"))
    .map(([outcome, count]) => `${outcome} ${count}`)
    .join("、");
}

/** 分けた候補から、レベルごとに採った問題。`shortPegCounts` は、候補が尽きたペグの数。 */
type PickedPool = {
  levels: PegSolitaireProblemPool["levels"];
  shortPegCounts: ReadonlySet<number>;
  reports: string[];
};

function pickPool(
  blocksByPegCount: ReadonlyMap<number, readonly ClassifiedBlock[]>,
): PickedPool {
  const reader = createPositionReader();
  const takenFigures = new Set<PegFigure>();
  const shortPegCounts = new Set<number>();
  const reports: string[] = [];
  function createLevel(
    difficulty: PegSolitaireDifficulty,
  ): PegSolitaireProblemPoolEntry[] {
    const readPositionCounts = new Map<PegPosition, number>();
    const outcomes: string[] = [];
    const { pegCount: pegCounts, trapCount: trapCounts } =
      pegSolitaireLevelCombinations[difficulty];
    /** 間違いになる所の有無ごとに分けて、どちらの問題も同じだけ採る。 */
    const trapPresences = [...new Set([trapCounts.minimum > 0, true])];

    function* listGroup(pegCount: number, hasTrap: boolean) {
      for (const { matches } of blocksByPegCount.get(pegCount)!) {
        for (const match of matches) {
          if (
            match.difficulty !== difficulty ||
            match.trapCount > 0 !== hasTrap
          ) {
            continue;
          }
          reader.forgetIfFull();
          const candidate = createPegSolitairePoolCandidate(
            reader,
            match.position,
            match,
          );
          if (takenFigures.has(candidate.figure)) {
            outcomes.push(`ペグ${pegCount} same-figure-in-lower-level`);
          } else {
            readPositionCounts.set(match.position, match.readPositionCount);
            yield candidate;
          }
        }
      }
      shortPegCounts.add(pegCount);
    }

    const groups = [...blocksByPegCount.keys()]
      .filter((pegCount) => isInNumericRange(pegCount, pegCounts))
      .flatMap((pegCount) =>
        trapPresences.map((hasTrap) => listGroup(pegCount, hasTrap)),
      );
    const picked = pickPegSolitairePool(
      groups,
      {
        problemCount: getProblemCount(difficulty),
        sameCruxLimit: pegSolitairePoolPlans[difficulty].sameCruxLimit,
      },
      ({ pegCount }, outcome) => outcomes.push(`ペグ${pegCount} ${outcome}`),
    );
    for (const { figure } of picked) {
      takenFigures.add(figure);
    }
    reports.push(
      `- L${difficulty} ${picked.length}問: ${describeCounts(outcomes)}`,
    );
    return arrangePegSolitairePool(picked).map(({ position }) => [
      encodePegSolitairePegs(
        toPegSolitairePegs(orientPegSolitairePoolPosition(position)),
      ),
      readPositionCounts.get(position)!,
    ]);
  }
  return {
    levels: {
      "1": createLevel("1"),
      "2": createLevel("2"),
      "3": createLevel("3"),
      "4": createLevel("4"),
      "5": createLevel("5"),
    },
    shortPegCounts,
    reports,
  };
}

async function generatePool(): Promise<void> {
  const startedAt = performance.now();
  const ranges = difficultyLevels.map(
    ({ id }) => pegSolitaireLevelCombinations[id].pegCount,
  );
  const fewest = Math.min(...ranges.map(({ minimum }) => minimum));
  const most = Math.max(...ranges.map(({ maximum }) => maximum));
  const pegCounts = Array.from(
    { length: most - fewest + 1 },
    (_, index) => fewest + index,
  );
  const classifier = new CandidateClassifier(startedAt);
  function listBlocksByPegCount() {
    return new Map(
      pegCounts.map((pegCount) => [pegCount, classifier.listBlocks(pegCount)]),
    );
  }
  // 候補が尽きた組が無くなるまで分け足すので、途中の分け足し方によらず、全部の候補を分けてから採るのと同じ問題になる。
  let waiting = pegCounts;
  let pool: PickedPool;
  do {
    if (!(await classifier.classifyMore(waiting))) {
      console.log("期限までに候補を分け終わらなかった");
      process.exitCode = 3;
      return;
    }
    pool = pickPool(listBlocksByPegCount());
    waiting = [...pool.shortPegCounts].filter((pegCount) =>
      classifier.hasMore(pegCount),
    );
  } while (waiting.length > 0);
  console.log("## 分けた結果（A1・E1）");
  for (const [pegCount, blocks] of listBlocksByPegCount()) {
    console.log(
      `- ペグ${pegCount}: ${blocks.length * positionsPerBlock} 個まで見て、${addUpOutcomes(blocks)}`,
    );
  }
  console.log("\n## 採った問題（E1・E3）");
  console.log(pool.reports.join("\n"));
  writePool(pool.levels);
  console.log(
    `\n作った時間 ${((performance.now() - startedAt) / 1000).toFixed(0)}秒`,
  );
}

/** 読む量の軽い順に並べて等分し、それぞれの真ん中を採る。軽い順のまま書き出す。 */
function pickReviewPool(pool: PegSolitaireProblemPool): void {
  const reader = createPositionReader();
  function pickLevel(
    difficulty: PegSolitaireDifficulty,
  ): PegSolitaireProblemPoolEntry[] {
    const sorted = pool.levels[difficulty]
      .map((entry) => {
        const analysis = analyzePegPosition(
          reader,
          readPegPosition(decodePegSolitairePegs(entry[0])),
        );
        if (analysis.status !== "analyzed") {
          throw new RangeError(`${entry[0]} cannot be analyzed`);
        }
        return { entry, features: analysis.features };
      })
      .sort(
        (left, right) =>
          left.features.heaviestReadPositionCount -
            right.features.heaviestReadPositionCount ||
          left.features.readPositionCount - right.features.readPositionCount ||
          left.features.readingDepth - right.features.readingDepth ||
          left.entry[0].localeCompare(right.entry[0], "en"),
      );
    return Array.from(
      { length: reviewProblemCount },
      (_, part) =>
        sorted[Math.floor(((part + 0.5) * sorted.length) / reviewProblemCount)]!
          .entry,
    );
  }
  writePool({
    "1": pickLevel("1"),
    "2": pickLevel("2"),
    "3": pickLevel("3"),
    "4": pickLevel("4"),
    "5": pickLevel("5"),
  });
}

function describeCounts(values: readonly (string | number)[]): string {
  return countOccurrences(values, { numeric: true })
    .map(([key, count]) => `${key} ${count}`)
    .join("、");
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const sorted = sortAscending(values);
  const [low, middle, high, minimum, maximum] = [0.1, 0.5, 0.9, 0, 1].map(
    (ratio) => Number(lowerQuantile(sorted, ratio).toFixed(2)),
  );
  return `${low}/${middle}/${high} (${minimum}〜${maximum})`;
}

function getAverage(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function describeAverageRatio(ratios: readonly number[]): string {
  return `${(100 * getAverage(ratios)).toFixed(0)}%`;
}

const featureLabels = {
  readingDepth: "読みの深さ",
  heaviestReadPositionCount: "1か所で読む並び",
  trapCount: "間違いになる所",
  readPositionCount: "読む並びの合計",
  pegCount: "ペグ",
  openingJumpCount: "1手目に跳べる手",
  shallowReaderClearRatio: "3手先まで読む人が解ける割合の最大",
  explainedLossRatio: "間違いの理由を3つまでのペグで言える割合",
} as const satisfies Partial<
  Record<keyof PegSolitaireDifficultyFeatures, string>
>;

const featureKeys = Object.keys(
  featureLabels,
) as (keyof typeof featureLabels)[];

function printFeatureTable(
  problems: readonly VerifiedProblem[],
  labelOf: (problem: VerifiedProblem) => string,
): void {
  console.log(
    `| | 件数 | ${featureKeys.map((key) => featureLabels[key]).join(" | ")} |`,
  );
  console.log(`|---|---|${featureKeys.map(() => "---").join("|")}|`);
  const groups = [...Map.groupBy(problems, labelOf)].sort(([left], [right]) =>
    left.localeCompare(right, "en", { numeric: true }),
  );
  for (const [label, group] of groups) {
    const cells = featureKeys.map((key) =>
      describeDistribution(group.map(({ features }) => features[key])),
    );
    console.log(`| ${label} | ${group.length} | ${cells.join(" | ")} |`);
  }
}

function printLevelRows(
  problems: readonly VerifiedProblem[],
  rows: readonly {
    label: string;
    describe: (group: readonly VerifiedProblem[]) => string;
  }[],
): void {
  console.log(
    `| | ${difficultyLevels.map(({ id }) => `L${id}`).join(" | ")} |`,
  );
  console.log(`|---|${difficultyLevels.map(() => "---").join("|")}|`);
  for (const { label, describe } of rows) {
    const cells = difficultyLevels.map(({ id }) =>
      describe(problems.filter(({ difficulty }) => difficulty === id)),
    );
    console.log(`| ${label} | ${cells.join(" | ")} |`);
  }
}

function describeShare(
  group: readonly VerifiedProblem[],
  matches: (problem: VerifiedProblem) => boolean,
): string {
  return `${((100 * group.filter(matches).length) / group.length).toFixed(0)}%`;
}

/** 読みの深さだけで見たレベル。 */
function getLevelOfDepth(readingDepth: number | null): number {
  const depth = readingDepth ?? Number.POSITIVE_INFINITY;
  return Number(
    difficultyLevels.find(
      ({ id }) =>
        depth <= pegSolitaireLevelCombinations[id].readingDepth.maximum,
    )?.id ?? 5,
  );
}

function getLevelShift(
  { difficulty }: VerifiedProblem,
  readingDepth: number | null,
): number {
  return Math.abs(getLevelOfDepth(readingDepth) - Number(difficulty));
}

function describeProblem({ encodedPegs, features }: VerifiedProblem): string {
  const { identity } = toPegSolitairePooledProblem([
    encodedPegs,
    features.readPositionCount,
  ]);
  return `ペグ${features.pegCount} 深さ${features.readingDepth} 読む並び${features.heaviestReadPositionCount}（合計${features.readPositionCount}） 間違いになる所${features.trapCount} /puzzles/peg-solitaire/play/${createProblemId(identity)} ${encodedPegs}`;
}

/** 盤の行と列ごとに、ペグが1つ以上ある問題の数。 */
function printPegPlacement(problems: readonly VerifiedProblem[]): void {
  const pegCells = problems.map(({ encodedPegs }) => {
    const pegs = decodePegSolitairePegs(encodedPegs);
    return pegSolitaireCrossBoard.holes.filter(
      (_, holeIndex) => pegs[holeIndex],
    );
  });
  const lineNumbers = Array.from(
    { length: pegSolitaireCrossBoard.rowCount },
    (_, index) => index,
  );
  console.log("\n## ペグがある問題の数（E2）");
  console.log(`| | ${lineNumbers.map((line) => line + 1).join(" | ")} |`);
  console.log(`|---|${lineNumbers.map(() => "---").join("|")}|`);
  for (const [label, axis] of [
    ["行", "row"],
    ["列", "column"],
  ] as const) {
    const counts = lineNumbers.map(
      (line) =>
        pegCells.filter((cells) => cells.some((cell) => cell[axis] === line))
          .length,
    );
    console.log(`| ${label} | ${counts.join(" | ")} |`);
  }
}

function printNotableProblems(problems: readonly VerifiedProblem[]): void {
  function sortByReading(group: readonly VerifiedProblem[]): VerifiedProblem[] {
    return group.toSorted(
      (left, right) =>
        left.features.heaviestReadPositionCount -
          right.features.heaviestReadPositionCount ||
        left.features.readPositionCount - right.features.readPositionCount ||
        left.encodedPegs.localeCompare(right.encodedPegs, "en"),
    );
  }
  console.log("\n## 代表・最も軽い・最も重い問題と、ペグ9個の境界の問題");
  for (const { id } of difficultyLevels) {
    const level = sortByReading(
      problems.filter(({ difficulty }) => difficulty === id),
    );
    const samePegCount = level.filter(
      ({ features }) => features.pegCount === 9,
    );
    const notable = {
      代表: level[Math.floor(level.length / 2)],
      最も軽い: level[0],
      最も重い: level.at(-1),
      ペグ9個: samePegCount[Math.floor(samePegCount.length / 2)],
    };
    for (const [label, problem] of Object.entries(notable)) {
      if (problem) {
        console.log(`- L${id} ${label}: ${describeProblem(problem)}`);
      }
    }
  }
}

/** 似た問題・同じ山場・番号の近さを、問題集の全部の組から数え直す。 */
function listPoolRuleFailures(problems: readonly VerifiedProblem[]): string[] {
  const reader = createPositionReader();
  const candidates = problems.map(({ difficulty, encodedPegs, features }) => {
    reader.forgetIfFull();
    return {
      difficulty,
      encodedPegs,
      ...createPegSolitairePoolCandidate(
        reader,
        readPegPosition(decodePegSolitairePegs(encodedPegs)),
        { difficulty, readingDepth: features.readingDepth },
      ),
    };
  });
  return difficultyLevels.flatMap(({ id }) => {
    const level = candidates.filter(({ difficulty }) => difficulty === id);
    const { sameCruxLimit } = pegSolitairePoolPlans[id];
    const problemCount = options.has("count")
      ? getProblemCount(id)
      : level.length;
    const cruxFigures = new Set(
      level.flatMap((candidate) => [...candidate.cruxFigures]),
    );
    const sameFigureCount = level.filter((candidate) =>
      candidates.some(
        (other) => other.difficulty < id && other.figure === candidate.figure,
      ),
    ).length;
    return [
      ...level.flatMap((candidate, index) =>
        level.slice(0, index).flatMap((other) => {
          const similarity = findPegSolitaireSimilarity(candidate, other);
          return similarity === null
            ? []
            : [
                `L${id} ${candidate.encodedPegs} と ${other.encodedPegs}: ${similarity}`,
              ];
        }),
      ),
      ...[...cruxFigures]
        .filter((figure) => countSameCrux(level, figure) > sameCruxLimit)
        .map((figure) => `L${id} 山場 ${figure} の問題が多すぎる`),
      // レビュー用は軽い順に並べるので、番号を離さない。
      ...(level.length <= reviewProblemCount ? [] : level).flatMap(
        (candidate, index) =>
          level
            .slice(Math.max(0, index - PEG_SOLITAIRE_SAME_CRUX_GAP), index)
            .filter((other) => sharesCrux(candidate, other))
            .map(
              () =>
                `L${id} ${index + 1}番: 直前の${PEG_SOLITAIRE_SAME_CRUX_GAP}問に同じ山場の問題がある`,
            ),
      ),
      ...(sameFigureCount > 0
        ? [`L${id} 下のレベルと同じ形の問題が ${sameFigureCount} 問ある`]
        : []),
      ...(level.length === problemCount
        ? []
        : [`L${id} 問題が ${problemCount} 問ではなく ${level.length} 問`]),
    ];
  });
}

function sharesCrux(
  candidate: PegSolitairePoolCandidate,
  other: PegSolitairePoolCandidate,
): boolean {
  return !candidate.cruxFigures.isDisjointFrom(other.cruxFigures);
}

async function verifyPool(): Promise<void> {
  const startedAt = performance.now();
  const poolPath = options.read("pool") ?? bundledPoolPath;
  const pool = readPool(poolPath);
  const jobs = difficultyLevels.flatMap(({ id }) =>
    pool.levels[id].map((entry) => ({ difficulty: id, entry })),
  );
  const results = await workers.runInProcesses(
    "verifyEntry",
    jobs,
    options.readPositiveInteger("jobs", 4),
  );
  const problems = results.flatMap(({ problem }) => problem ?? []);
  const problemIds = jobs.map(({ entry }) =>
    createProblemId(toPegSolitairePooledProblem(entry).identity),
  );
  const failures = [
    ...results.flatMap((result) => result.failures),
    ...listPoolRuleFailures(problems),
    ...(new Set(problemIds).size === problemIds.length
      ? []
      : ["同じ問題 ID が2つ以上ある"]),
  ];

  console.log("## 特徴（10/50/90 と最小〜最大。B1・B3・C1・C3）");
  printFeatureTable(problems, ({ difficulty }) => `L${difficulty}`);
  console.log("\n## ペグの数をそろえた隣のレベル（A5・B2）");
  printFeatureTable(
    problems,
    ({ difficulty, features }) => `ペグ${features.pegCount} L${difficulty}`,
  );
  console.log("\n## 順位相関（A5・B2・B4）");
  // レベル1には、読む並びが無い。
  for (const { id } of difficultyLevels.slice(1)) {
    const level = problems.filter(({ difficulty }) => difficulty === id);
    const correlation = correlateRanks(
      level.map(({ features }) => features.pegCount),
      level.map(({ features }) => features.heaviestReadPositionCount),
    );
    console.log(
      `- L${id} の中の、ペグの数と1か所で読む並び: ${correlation.toFixed(2)}`,
    );
  }
  for (const [label, group] of [
    ["全体", problems],
    ["L4 の中", problems.filter(({ difficulty }) => difficulty === "4")],
    ["L5 の中", problems.filter(({ difficulty }) => difficulty === "5")],
  ] as const) {
    const correlation = correlateRanks(
      group.map(({ features }) => features.heaviestReadPositionCount),
      group.map(({ features }) => features.trapCount),
    );
    console.log(
      `- ${label}の、1か所で読む並びと間違いになる所: ${correlation.toFixed(2)}`,
    );
  }
  console.log(
    `- 全体の、ペグの数とレベル: ${correlateRanks(
      problems.map(({ features }) => features.pegCount),
      problems.map(({ difficulty }) => Number(difficulty)),
    ).toFixed(2)}`,
  );

  console.log("\n## 取り消さずに1つにできる割合（平均。D1）");
  printLevelRows(problems, [
    ...playStyles.map(({ label }, index) => ({
      label,
      describe: (group: readonly VerifiedProblem[]) =>
        describeAverageRatio(
          group.map(({ clearRatios }) => clearRatios[index]!),
        ),
    })),
    ...rescueStyles.map(({ label }, index) => ({
      label,
      describe: (group: readonly VerifiedProblem[]) =>
        describeAverageRatio(
          group.map(({ rescueClearRatios }) => rescueClearRatios[index]!),
        ),
    })),
  ]);
  console.log("\n## 跳んでは戻す人・届き合わないことに気づかない人（D1・A3）");
  printLevelRows(problems, [
    ...retractionReadingDepths.map((readingDepth, index) => ({
      label: `${readingDepth}手先まで読んで跳んでは戻す人が、取り消す手の数`,
      describe: (group: readonly VerifiedProblem[]) =>
        describeDistribution(
          group.flatMap(({ retractionCounts }) => retractionCounts[index]!),
        ),
    })),
    {
      label: "間違いの手の後、跳べなくなるまでの最も多い手数",
      describe: (group) =>
        describeDistribution(
          group.map(({ jumpCountAfterTrap }) => jumpCountAfterTrap),
        ),
    },
    {
      label: "跳べなくなって初めて気づく人で、レベルが変わる問題",
      describe: (group) =>
        describeShare(
          group,
          (problem) => getLevelShift(problem, problem.stuckReadingDepth) > 0,
        ),
    },
    {
      label: "そのうち、2段以上変わる問題",
      describe: (group) =>
        describeShare(
          group,
          (problem) => getLevelShift(problem, problem.stuckReadingDepth) > 1,
        ),
    },
    {
      label: "近い仲間に寄せる人で、レベルが変わる問題",
      describe: (group) =>
        describeShare(
          group,
          (problem) => getLevelShift(problem, problem.nearestReadingDepth) > 0,
        ),
    },
    {
      label: "そのうち、2段以上変わる問題",
      describe: (group) =>
        describeShare(
          group,
          (problem) => getLevelShift(problem, problem.nearestReadingDepth) > 1,
        ),
    },
  ]);
  printPegPlacement(problems);
  printNotableProblems(problems);

  const json = readFileSync(poolPath);
  console.log(
    `\n問題集: ${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト（E4）`,
  );
  if (poolPath === bundledPoolPath) {
    const selectionTimes = jobs.map(({ difficulty }, index) => {
      const selectedAt = performance.now();
      selectPegSolitaireProblemById(difficulty, problemIds[index]!);
      return performance.now() - selectedAt;
    });
    console.log(
      `選んで復元する時間: ${describeDistribution(selectionTimes)} ms`,
    );
  }
  console.log(
    `確かめた時間: ${((performance.now() - startedAt) / 1000).toFixed(0)}秒`,
  );
  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log(`--verify: ${jobs.length} 問、不一致 0 件`);
}

if (isWorkerProcess()) {
  await workers.serve();
} else if (options.has("verify")) {
  await verifyPool();
} else if (options.has("review")) {
  pickReviewPool(readPool(options.read("review")!));
} else {
  await generatePool();
}
