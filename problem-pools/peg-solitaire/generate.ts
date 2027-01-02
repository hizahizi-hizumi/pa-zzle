import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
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
import type { PegFigure } from "@/games/peg-solitaire/problem/generation/symmetry";
import { listPegSolitaireCandidates } from "@/games/peg-solitaire/problem/generator";
import { PEG_SOLITAIRE_GENERATOR_VERSION } from "@/games/peg-solitaire/problem/problem";
import {
  decodePegSolitairePegs,
  encodePegSolitairePegs,
  listPegSolitairePoolEntries,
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

/**
 * ペグの数ごとに、分けて調べる候補の上限。無いものは全部調べる。1,362,899個あるペグ11個は、全部のレベルがそろう所より余分に見た
 * 所で止める。
 */
const examinedCounts: Readonly<Record<number, number>> = { 11: 227_800 };

const usage = `Usage: bun run --cwd problem-pools generate peg-solitaire [options]

1つにできる並びを、ペグの数ごとに全部並べ、種で決まる順に分けて、レベルごとに採る。ペグの数を順に回り、同じレベルの問題と
似ているか、同じ山場の問題が多すぎるか、下のレベルの問題と同じ形の候補は除く。

Options:
  --jobs <n>         並列ワーカー数 (default: 4)
  --cache-dir <d>    分けた結果を <d> へ書き足し、あれば続きから作る。分け方を変えたら、別の <d> にする
  --deadline <s>     この秒数を過ぎたら新しい候補を分けず、分けた所までを残して終える（終わっていなければ終了コード 3）
  --verify           生成せず、同梱の問題集の全問を、盤だけから別の手順で数え直してレベルと読む量を確かめ、似た問題・同じ山場・並びを
                     全部の組から数え直し、分布・素朴な解き方・代表の問題・大きさ・選ぶ時間を出す`;

const options = readToolOptions(usage, {
  values: ["jobs", "cache-dir", "deadline"],
  flags: ["verify"],
});

const outputPath = new URL(
  "../../frontend/src/games/peg-solitaire/problem/problem-pool.json",
  import.meta.url,
);

/** レベルに当たった候補。 */
type Match = {
  position: PegPosition;
  difficulty: PegSolitaireDifficulty;
  readingDepth: number;
  readPositionCount: number;
};

type Block = { pegCount: number; blockIndex: number };

/** `outcomes` は、レベル、提供しない、評価できない、などの分け方ごとの数。 */
type ClassifiedBlock = Block & {
  matches: Match[];
  outcomes: [string, number][];
};

const blockReader = createPositionReader();

function classifyBlock({
  positions,
  ...block
}: Block & { positions: readonly PegPosition[] }): ClassifiedBlock {
  const assessments = positions.map((position) => {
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
  /** 読まずに跳んでは戻す人が取り消す手の数。 */
  retractionCounts: number[];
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
  { label: "3手先まで読み、残りからでたらめ", styleId: null, depth: 3 },
  { label: "2手先まで読み、囲む四角を狭くする", styleId: "frame", depth: 2 },
  { label: "1手先まで読み、外側のペグから跳ばす", styleId: "outer", depth: 1 },
  { label: "近い仲間。読まない", styleId: "nearest", depth: 0 },
  { label: "近い仲間。1手先まで読む", styleId: "nearest", depth: 1 },
  { label: "近い仲間。2手先", styleId: "nearest", depth: 2 },
  { label: "近い仲間。3手先", styleId: "nearest", depth: 3 },
  { label: "近い仲間。4手先", styleId: "nearest", depth: 4 },
] as const;

const retractionTrialCount = 5;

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
  return {
    failures,
    problem: {
      difficulty,
      encodedPegs,
      features,
      clearRatios: playStyles.map(({ styleId, depth }) =>
        reader.measureClearRatio(position, styleId, depth),
      ),
      retractionCounts: Array.from(
        { length: retractionTrialCount },
        (_, trial) =>
          countNaturalPlayRetractions(
            position,
            createProblemSeededRandom(
              `peg-solitaire-play:${encodedPegs}:${trial}`,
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

/** ペグの数ごとに、分けた候補を、見る順に並べる。途中で止めたら null。 */
async function classifyCandidates(
  startedAt: number,
): Promise<ReadonlyMap<number, readonly ClassifiedBlock[]> | null> {
  const pegCounts = difficultyLevels.flatMap(({ id }) => {
    const { minimum, maximum } = pegSolitaireLevelCombinations[id].pegCount;
    return [minimum, maximum];
  });
  const [fewest, most] = [Math.min(...pegCounts), Math.max(...pegCounts)];
  const candidates = listPegSolitaireCandidates(most);
  const cacheDirectory = options.read("cache-dir");
  const cachePath =
    cacheDirectory &&
    path.join(cacheDirectory, "peg-solitaire-candidates.jsonl");
  const done = new Map(
    (cachePath ? resumeJsonLines<ClassifiedBlock>(cachePath) : []).map(
      (block) => [getBlockKey(block), block],
    ),
  );
  const blocks: (Block & { positions: readonly PegPosition[] })[] = [];
  for (let pegCount = fewest; pegCount <= most; pegCount += 1) {
    const examined = candidates
      .get(pegCount)!
      .slice(0, examinedCounts[pegCount]);
    console.log(
      `ペグ${pegCount}: 1つにできる並び ${candidates.get(pegCount)!.length}、うち ${examined.length} を分ける`,
    );
    for (let start = 0; start < examined.length; start += positionsPerBlock) {
      blocks.push({
        pegCount,
        blockIndex: start / positionsPerBlock,
        positions: examined.slice(start, start + positionsPerBlock),
      });
    }
  }

  const waiting = blocks.filter((block) => !done.has(getBlockKey(block)));
  const batchSize = 3;
  const batches = Array.from(
    { length: Math.ceil(waiting.length / batchSize) },
    (_, index) => waiting.slice(index * batchSize, (index + 1) * batchSize),
  );
  const deadlineSeconds = options.readPositiveInteger(
    "deadline",
    Number.MAX_SAFE_INTEGER,
  );
  await drainQueue(
    batches,
    options.readPositiveInteger("jobs", 4),
    async (batch) => {
      const classified = await workers.runInOneProcess("classifyBlock", batch);
      if (cachePath) {
        appendJsonLines(cachePath, classified);
      }
      for (const block of classified) {
        done.set(getBlockKey(block), block);
      }
    },
    startedAt + deadlineSeconds * 1000,
  );
  if (blocks.some((block) => !done.has(getBlockKey(block)))) {
    console.log(`分けた候補の塊: ${done.size} / ${blocks.length}`);
    return null;
  }
  return Map.groupBy(
    blocks.map((block) => done.get(getBlockKey(block))!),
    ({ pegCount }) => pegCount,
  );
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

async function generatePool(): Promise<void> {
  const startedAt = performance.now();
  const blocksByPegCount = await classifyCandidates(startedAt);
  if (blocksByPegCount === null) {
    process.exitCode = 3;
    return;
  }
  console.log("\n## 分けた結果（A1・E1）");
  for (const [pegCount, blocks] of blocksByPegCount) {
    console.log(`- ペグ${pegCount}: ${addUpOutcomes(blocks)}`);
  }

  const reader = createPositionReader();
  const takenFigures = new Set<PegFigure>();
  console.log("\n## 採った問題（E1・E3）");
  function createLevel(
    difficulty: PegSolitaireDifficulty,
  ): PegSolitaireProblemPoolEntry[] {
    const readPositionCounts = new Map<PegPosition, number>();
    const outcomes: string[] = [];
    const groups = [...blocksByPegCount!].map(([pegCount, blocks]) => ({
      pegCount,
      candidates: blocks
        .values()
        .flatMap(({ matches }) => matches)
        .filter((match) => match.difficulty === difficulty)
        .map((match) => {
          reader.forgetIfFull();
          readPositionCounts.set(match.position, match.readPositionCount);
          return createPegSolitairePoolCandidate(reader, match.position, match);
        })
        .filter(({ figure }) => {
          const isNew = !takenFigures.has(figure);
          if (!isNew) {
            outcomes.push(`ペグ${pegCount} same-figure-in-lower-level`);
          }
          return isNew;
        }),
    }));
    const picked = pickPegSolitairePool(
      groups,
      pegSolitairePoolPlans[difficulty],
      ({ pegCount }, outcome) => outcomes.push(`ペグ${pegCount} ${outcome}`),
    );
    for (const { figure } of picked) {
      takenFigures.add(figure);
    }
    console.log(
      `- L${difficulty} ${picked.length}問: ${describeCounts(outcomes)}`,
    );
    return arrangePegSolitairePool(picked).map(({ position }) => [
      encodePegSolitairePegs(
        toPegSolitairePegs(orientPegSolitairePoolPosition(position)),
      ),
      readPositionCounts.get(position)!,
    ]);
  }
  const levels: PegSolitaireProblemPool["levels"] = {
    "1": createLevel("1"),
    "2": createLevel("2"),
    "3": createLevel("3"),
    "4": createLevel("4"),
    "5": createLevel("5"),
  };
  writeFileSync(
    outputPath,
    formatPoolJson(
      { generatorVersion: PEG_SOLITAIRE_GENERATOR_VERSION },
      levels,
    ),
  );
  console.log(
    `\n作った時間 ${((performance.now() - startedAt) / 1000).toFixed(0)}秒`,
  );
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

const featureLabels = {
  readingDepth: "読みの深さ",
  heaviestReadPositionCount: "1か所で読む並び",
  trapCount: "間違いになる所",
  readPositionCount: "読む並びの合計",
  pegCount: "ペグ",
  openingJumpCount: "1手目に跳べる手",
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
  return readingDepth === null ? 5 : Math.min(Math.max(readingDepth, 1), 5);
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
    const { problemCount, sameCruxLimit } = pegSolitairePoolPlans[id];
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
      ...level.flatMap((candidate, index) =>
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
  const jobs = difficultyLevels.flatMap(({ id }) =>
    listPegSolitairePoolEntries(id).map((entry) => ({ difficulty: id, entry })),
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
  // 間違いになる所の数は、レベル4より下では1つに決まっている。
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
  printLevelRows(
    problems,
    playStyles.map(({ label }, index) => ({
      label,
      describe: (group) =>
        `${(100 * getAverage(group.map(({ clearRatios }) => clearRatios[index]!))).toFixed(0)}%`,
    })),
  );
  console.log(
    "\n## 読まずに跳んでは戻す人・届き合わないことに気づかない人（D1・A3）",
  );
  printLevelRows(problems, [
    {
      label: "読まずに跳んでは戻す人が、取り消す手の数",
      describe: (group) =>
        describeDistribution(
          group.flatMap(({ retractionCounts }) => retractionCounts),
        ),
    },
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

  const json = readFileSync(outputPath);
  console.log(
    `\n問題集: ${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト（E4）`,
  );
  const selectionTimes = jobs.map(({ difficulty }, index) => {
    const selectedAt = performance.now();
    selectPegSolitaireProblemById(difficulty, problemIds[index]!);
    return performance.now() - selectedAt;
  });
  console.log(`選んで復元する時間: ${describeDistribution(selectionTimes)} ms`);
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
} else {
  await generatePool();
}
