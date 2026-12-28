import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createProblemId } from "@pa-zzle/shared/problem-id";
import {
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
} from "@/games/difficulty";
import {
  assessLightsOffDifficulty,
  lightsOffPooledTotalCosts,
} from "@/games/lights-off/difficulty";
import {
  analyzeLightsOffDifficulty,
  type LightsOffDifficultyFeatures,
} from "@/games/lights-off/problem/difficulty-analysis";
import {
  listCells,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  createLightsOffReader,
  type LightsOffReadingStep,
} from "@/games/lights-off/problem/generation/human-solver";
import { listLightsOffMinimumSolutions } from "@/games/lights-off/problem/generation/minimum-solutions";
import {
  areLightsOffProblemsSimilar,
  areLightsOffProblemsTooClose,
  arrangeLightsOffPool,
  countLightsOffLayouts,
  createLightsOffPoolCandidate,
  getHeavyTotalCost,
  getLightsOffGroupKey,
  LIGHTS_OFF_LAYOUT_USE_LIMIT,
  LIGHTS_OFF_SAME_LAYOUT_GAP,
  LIGHTS_OFF_SIMILAR_PROBLEM_GAP,
  type LightsOffPoolCandidate,
  listLightsOffPoolGroups,
  shareOutLightsOffProblems,
} from "@/games/lights-off/problem/generation/pool-rules";
import { createLightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";
import {
  lightsOffSmallBoard,
  listLightsOffSmallBoardProblems,
  pickLightsOffSmallBoardProblems,
  turnLightsOffSolutionsApart,
} from "@/games/lights-off/problem/generation/small-board";
import { generateLightsOffCandidate } from "@/games/lights-off/problem/generator";
import {
  LIGHTS_OFF_GENERATOR_VERSION,
  type LightsOffGenerationConditions,
} from "@/games/lights-off/problem/problem";
import {
  decodeLightsOffSolution,
  encodeLightsOffSolution,
  type LightsOffProblemPool,
  type LightsOffProblemPoolEntry,
  listLightsOffPoolEntries,
  toLightsOffPooledProblem,
} from "@/games/lights-off/problem/problem-pool";
import {
  restoreLightsOffProblem,
  selectLightsOffProblemById,
} from "@/games/lights-off/problem-selection";
import {
  createEmptyLightsOffCellFlags,
  type LightsOffBoard,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";
import { createProblemSeededRandom } from "@/games/problem-seed";
import { countOccurrences } from "../toolkit/counts";
import {
  appendJsonLines,
  resumeJsonLines,
  takeContiguous,
} from "../toolkit/jsonl";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import { correlateRanks, interpolatedQuantile } from "../toolkit/statistics";
import { defineWorkers, drainQueue, isWorkerProcess } from "../toolkit/workers";

const defaultPerLevel = 500;
/** 1つの組で調べる候補の上限。時間で打ち切ると、機械の速さで問題集が変わるので、候補の数で止める。 */
const candidatesPerGroup = 6000;
/** 1つのワーカーに渡す候補の数。 */
const candidatesPerBlock = 120;

const usage = `Usage: bun run --cwd problem-pools generate lights-off [options]

レベルごとに、盤の大きさ・穴の数・押す数の組へ同じ数ずつ割り当てて作る。5×5 は押し方を全部数え上げ、ほかは候補番号の順に作る。
同じレベルの問題と、回転・裏返しで重ねて、答えが同じか、押すマスが1つ多いか少ないか、1つが隣へずれただけの候補は除く。
同じ穴の形の問題は${LIGHTS_OFF_LAYOUT_USE_LIMIT}問まで。1つの組で調べる候補は${candidatesPerGroup}個までで、足りない分は後の組へ回す。

Options:
  --per-level <n>    レベルごとの問題数 (default: ${defaultPerLevel})
  --jobs <n>         並列ワーカー数 (default: 4)
  --cache-dir <d>    調べた結果を組ごとに <d> へ追記し、あれば読んで続きから作る
  --deadline <s>     この秒数を過ぎたら新しい候補を流さず、調べた分を残して終える（終わっていなければ終了コード 3）
  --verify           生成せず、同梱の問題集の全問を盤だけから解き直して最少の数・レベル・読む量を確かめ、似た問題・穴の形・並びを
                     数え直し、分布・代表の問題・JSON の大きさ・選択時間を出す`;

const options = readToolOptions(usage, {
  values: ["per-level", "jobs", "deadline", "cache-dir"],
  flags: ["verify"],
});

const outputPath = new URL(
  "../../frontend/src/games/lights-off/problem/problem-pool.json",
  import.meta.url,
);

/** 問題集の1問と、並べるときに見る、始めに点いている明かりの数。 */
type Hit = { entry: LightsOffProblemPoolEntry; lightCount: number };

type Block = {
  difficulty: DifficultyLevel;
  group: LightsOffGenerationConditions;
  blockIndex: number;
};

type ScannedBlock = {
  blockIndex: number;
  milliseconds: number;
  /** 候補番号の順。採れない候補は、その理由。 */
  results: readonly (Hit | string)[];
};

function encodeSolution(board: LightsOffBoard, solution: bigint): string {
  const pressedCells = new Set(listCells(solution));
  return encodeLightsOffSolution({
    board,
    flags: createEmptyLightsOffCellFlags(board).map((_, cellIndex) =>
      pressedCells.has(cellIndex),
    ),
  });
}

function scanBlock({ difficulty, group, blockIndex }: Block): ScannedBlock {
  const startedAt = performance.now();
  const results = Array.from({ length: candidatesPerBlock }, (_, order) => {
    const result = generateLightsOffCandidate(
      difficulty,
      group,
      blockIndex * candidatesPerBlock + order,
    );
    if (result.status === "rejected") {
      return result.reason;
    }
    const { board, solution, workload, lightCount } = result;
    const entry: LightsOffProblemPoolEntry = [
      encodeSolution(board, solution),
      workload.stepCount,
      workload.heaviestStepCost,
      workload.totalCost,
    ];
    return { entry, lightCount };
  });
  return {
    blockIndex,
    milliseconds: performance.now() - startedAt,
    results,
  };
}

function toPoolCandidate({ entry, lightCount }: Hit): LightsOffPoolCandidate {
  const [encodedSolution, , , totalCost] = entry;
  return createLightsOffPoolCandidate({
    encodedSolution,
    lightCount,
    totalCost,
  });
}

/** 1問ぶんの、盤だけからの確かめ直し。 */
type VerifiedProblem = {
  difficulty: DifficultyLevel;
  entry: LightsOffProblemPoolEntry;
  features: LightsOffDifficultyFeatures;
  steps: readonly LightsOffReadingStep[];
};

type VerificationJob = {
  difficulty: DifficultyLevel;
  entry: LightsOffProblemPoolEntry;
};

function verifyEntry({ difficulty, entry }: VerificationJob): {
  failures: string[];
  problem: VerifiedProblem | null;
} {
  const failures: string[] = [];
  const label = `L${difficulty} ${entry[0]}`;
  const pooled = toLightsOffPooledProblem(entry);
  const { problem, identity, minimumPressCount, workload } = pooled;
  const { board, initialLights } = problem;
  const solution = decodeLightsOffSolution(entry[0]).flags;
  const minimumSolutions = listLightsOffMinimumSolutions(board, initialLights);
  if (JSON.stringify(minimumSolutions) !== JSON.stringify([solution])) {
    failures.push(`${label}: 答えが、最少のただ1つの消し方でない`);
  }
  if (
    JSON.stringify(restoreLightsOffProblem(identity)) !== JSON.stringify(pooled)
  ) {
    failures.push(`${label}: identity から同じ問題を復元できない`);
  }
  const { steps } = createLightsOffReader(
    createLightsOffReadingBoard(board),
  ).trace(
    toCellSet(listFlaggedLightsOffCells(initialLights)),
    minimumPressCount,
  );
  const pressedCells = steps
    .flatMap((step) => step.pressedCells)
    .sort((left, right) => left - right);
  if (
    JSON.stringify(pressedCells) !==
    JSON.stringify(listFlaggedLightsOffCells(solution))
  ) {
    failures.push(`${label}: 読んで決めたマスが答えと違う`);
  }
  const assessment = assessLightsOffDifficulty(
    analyzeLightsOffDifficulty(problem),
  );
  if (
    assessment.status !== "classified" ||
    assessment.difficulty !== difficulty
  ) {
    failures.push(`${label}: 分類し直すと ${JSON.stringify(assessment)}`);
    return { failures, problem: null };
  }
  const { features } = assessment;
  const { stepCount, heaviestStepCost, totalCost } = features;
  if (
    JSON.stringify({ stepCount, heaviestStepCost, totalCost }) !==
    JSON.stringify(workload)
  ) {
    failures.push(`${label}: 読む量が測り直した値と合わない`);
  }
  if (!isInNumericRange(totalCost, lightsOffPooledTotalCosts[difficulty])) {
    failures.push(`${label}: 読む量の合計が採る範囲の外`);
  }
  return { failures, problem: { difficulty, entry, features, steps } };
}

const workers = defineWorkers(import.meta.url, { scanBlock, verifyEntry });

type Selection = {
  chosen: Hit[];
  tooCloseCount: number;
  crowdedLayoutCount: number;
  /** 調べた候補が尽き、続きの候補が要る組。 */
  hungryGroups: {
    group: LightsOffGenerationConditions;
    lackingCount: number;
  }[];
};

/** 5×5 の問題を採り、残りの組へ割り当てた数を決めた、候補を調べる前の計画。 */
type LevelPlan = {
  smallBoardHits: readonly Hit[];
  drawnGroups: readonly {
    group: LightsOffGenerationConditions;
    share: number;
  }[];
};

/** 近くない問題がとれる数の上限と、同じ穴の形の上限から、組ごとに採れる数の上限を決めて割り当てる。 */
function planLevel(difficulty: DifficultyLevel, perLevel: number): LevelPlan {
  const groups = listLightsOffPoolGroups(difficulty);
  const smallBoardGroups = groups.filter(
    ({ size }) => size === lightsOffSmallBoard.size,
  );
  const smallBoardProblems =
    smallBoardGroups.length > 0
      ? listLightsOffSmallBoardProblems(difficulty)
      : [];

  function pickSmallBoardProblems(limits: readonly number[]) {
    return pickLightsOffSmallBoardProblems(
      smallBoardProblems,
      new Map(
        smallBoardGroups.map(({ pressCount }, index) => [
          pressCount,
          limits[index]!,
        ]),
      ),
      createProblemSeededRandom(`lights-off-small-board:${difficulty}`),
    );
  }

  const mostSmallBoardProblems = pickSmallBoardProblems(
    smallBoardGroups.map(() => Number.POSITIVE_INFINITY),
  );
  const layoutCounts = new Map<string, number>();

  function getLimit(group: LightsOffGenerationConditions): number {
    const { size, holeCount, pressCount } = group;
    if (size === lightsOffSmallBoard.size) {
      return mostSmallBoardProblems.filter(
        (problem) => problem.pressCount === pressCount,
      ).length;
    }
    if (holeCount === 0) {
      return Number.POSITIVE_INFINITY;
    }
    const layoutGroup = `${size}-${holeCount}`;
    const layoutCount =
      layoutCounts.get(layoutGroup) ?? countLightsOffLayouts(size, holeCount);
    layoutCounts.set(layoutGroup, layoutCount);
    const sharingGroupCount = groups.filter(
      (other) => other.size === size && other.holeCount === holeCount,
    ).length;
    return Math.floor(
      (layoutCount * LIGHTS_OFF_LAYOUT_USE_LIMIT) / sharingGroupCount,
    );
  }

  const shares = shareOutLightsOffProblems(perLevel, groups.map(getLimit));
  const smallBoardHits = pickSmallBoardProblems(
    smallBoardGroups.map((group) => shares[groups.indexOf(group)]!),
  ).map(({ solution, workload, lightCount }): Hit => {
    const { stepCount, heaviestStepCost, totalCost } = workload;
    return {
      entry: [
        encodeSolution(lightsOffSmallBoard, solution),
        stepCount,
        heaviestStepCost,
        totalCost,
      ],
      lightCount,
    };
  });
  return {
    smallBoardHits,
    drawnGroups: groups.flatMap((group, index) =>
      smallBoardGroups.includes(group)
        ? []
        : [{ group, share: shares[index]! }],
    ),
  };
}

/** 組の順、候補番号の順に採る。調べた候補だけから決まり、並列で調べた順に依らない。 */
function selectLevel(
  { smallBoardHits, drawnGroups }: LevelPlan,
  getResults: (
    group: LightsOffGenerationConditions,
  ) => readonly (Hit | string)[],
): Selection {
  const chosen = [...smallBoardHits];
  const candidates = chosen.map(toPoolCandidate);
  const layoutUses = new Map<string, number>();
  const hungryGroups: Selection["hungryGroups"] = [];
  let tooCloseCount = 0;
  let crowdedLayoutCount = 0;
  let shortage = 0;
  drawnGroups.forEach(({ group, share }, position) => {
    const extra = Math.ceil(shortage / (drawnGroups.length - position));
    const results = getResults(group).slice(0, candidatesPerGroup);
    let lackingCount = share + extra;
    for (const result of results) {
      if (lackingCount === 0) {
        break;
      }
      if (typeof result === "string") {
        continue;
      }
      const candidate = toPoolCandidate(result);
      if (
        candidates.some((other) =>
          areLightsOffProblemsTooClose(candidate, other),
        )
      ) {
        tooCloseCount += 1;
        continue;
      }
      const { layoutKey } = candidate;
      if (layoutKey !== null) {
        const useCount = layoutUses.get(layoutKey) ?? 0;
        if (useCount >= LIGHTS_OFF_LAYOUT_USE_LIMIT) {
          crowdedLayoutCount += 1;
          continue;
        }
        layoutUses.set(layoutKey, useCount + 1);
      }
      chosen.push(result);
      candidates.push(candidate);
      lackingCount -= 1;
    }
    if (lackingCount > 0 && results.length < candidatesPerGroup) {
      hungryGroups.push({ group, lackingCount });
    }
    shortage += lackingCount - extra;
  });
  return { chosen, tooCloseCount, crowdedLayoutCount, hungryGroups };
}

/** 穴の無い盤の向きを選び、図鑑の番号の順に並べる。 */
function finishLevel(
  difficulty: DifficultyLevel,
  chosen: readonly Hit[],
): LightsOffProblemPoolEntry[] {
  const candidates = chosen.map(toPoolCandidate);
  const hasHoles = candidates.some(({ layoutKey }) => layoutKey !== null);
  const solutions = hasHoles
    ? candidates.map(({ solution }) => solution)
    : turnLightsOffSolutionsApart(
        candidates,
        createProblemSeededRandom(`lights-off-orientation:${difficulty}`),
      );
  const hits = chosen.map(({ entry, lightCount }, index): Hit => {
    const [encodedSolution, ...workload] = entry;
    const { board } = decodeLightsOffSolution(encodedSolution);
    return {
      entry: [encodeSolution(board, solutions[index]!), ...workload],
      lightCount,
    };
  });
  const entryBySolution = new Map(hits.map(({ entry }) => [entry[0], entry]));
  return arrangeLightsOffPool(hits.map(toPoolCandidate)).map(
    ({ encodedSolution }) => entryBySolution.get(encodedSolution)!,
  );
}

async function generatePool(): Promise<void> {
  const perLevel = options.readPositiveInteger("per-level", defaultPerLevel);
  const jobs = options.readPositiveInteger("jobs", 4);
  const startedAt = performance.now();
  const deadline =
    startedAt +
    Number(options.read("deadline") ?? Number.POSITIVE_INFINITY) * 1000;
  const cacheDirectory = options.read("cache-dir");
  if (cacheDirectory !== undefined) {
    mkdirSync(cacheDirectory, { recursive: true });
  }
  const blocksByGroup = new Map<string, ScannedBlock[]>();

  function getLane(
    difficulty: DifficultyLevel,
    group: LightsOffGenerationConditions,
  ): { path: string | null; blocks: ScannedBlock[] } {
    const name = `${difficulty}-${getLightsOffGroupKey(group)}`;
    const path =
      cacheDirectory === undefined ? null : `${cacheDirectory}/${name}.jsonl`;
    const known = blocksByGroup.get(name);
    const blocks = known ?? (path === null ? [] : resumeJsonLines(path));
    blocksByGroup.set(name, blocks);
    return { path, blocks };
  }

  function getContiguousBlocks(
    difficulty: DifficultyLevel,
    group: LightsOffGenerationConditions,
  ): ScannedBlock[] {
    return takeContiguous(
      getLane(difficulty, group).blocks,
      ({ blockIndex }) => blockIndex,
    );
  }

  const plans = new Map(
    difficultyLevels.map(({ id }) => [id, planLevel(id, perLevel)]),
  );
  console.log(`割り当て ${formatSeconds(startedAt)}`);

  function selectAll(): Map<DifficultyLevel, Selection> {
    return new Map(
      [...plans].map(([id, plan]) => [
        id,
        selectLevel(plan, (group) =>
          getContiguousBlocks(id, group).flatMap(({ results }) => results),
        ),
      ]),
    );
  }

  let selections = selectAll();
  while (true) {
    const queue = [...selections].flatMap(([difficulty, { hungryGroups }]) =>
      hungryGroups.flatMap(({ group, lackingCount }): Block[] => {
        const blocks = getContiguousBlocks(difficulty, group);
        const results = blocks.flatMap((block) => block.results);
        const hitCount = results.filter(
          (result) => typeof result !== "string",
        ).length;
        const hitRatio = (hitCount + 1) / (results.length + candidatesPerBlock);
        const blockCount = Math.min(
          Math.ceil(lackingCount / hitRatio / candidatesPerBlock),
          jobs * 2,
          candidatesPerGroup / candidatesPerBlock - blocks.length,
        );
        return Array.from({ length: blockCount }, (_, order) => ({
          difficulty,
          group,
          blockIndex: blocks.length + order,
        }));
      }),
    );
    if (queue.length === 0) {
      break;
    }
    if (performance.now() > deadline) {
      console.log("期限を過ぎたので止める");
      process.exit(3);
    }
    await drainQueue(
      queue,
      jobs,
      async (block) => {
        const scanned = await workers.run("scanBlock", block);
        const { path, blocks } = getLane(block.difficulty, block.group);
        blocks.push(scanned);
        if (path !== null) {
          appendJsonLines(path, [scanned]);
        }
      },
      deadline,
    );
    selections = selectAll();
    console.log(
      `${formatSeconds(startedAt)}: ${[...selections]
        .map(([id, { chosen }]) => `L${id} ${chosen.length}/${perLevel}`)
        .join("、")}`,
    );
  }

  printGenerationReport(plans, selections, getContiguousBlocks);
  const short = [...selections].find(
    ([, { chosen }]) => chosen.length < perLevel,
  );
  if (short) {
    throw new Error(
      `L${short[0]} は候補の上限までで ${short[1].chosen.length} 問しか採れない`,
    );
  }
  const levels = Object.fromEntries(
    [...selections].map(([id, { chosen }]) => [id, finishLevel(id, chosen)]),
  ) as unknown as LightsOffProblemPool["levels"];
  writeFileSync(
    outputPath,
    formatPoolJson({ generatorVersion: LIGHTS_OFF_GENERATOR_VERSION }, levels),
  );
  console.log(`\n作った時間 ${formatSeconds(startedAt)}`);
}

function formatSeconds(startedAt: number): string {
  return `${((performance.now() - startedAt) / 1000).toFixed(0)}秒`;
}

function printGenerationReport(
  plans: ReadonlyMap<DifficultyLevel, LevelPlan>,
  selections: ReadonlyMap<DifficultyLevel, Selection>,
  getBlocks: (
    difficulty: DifficultyLevel,
    group: LightsOffGenerationConditions,
  ) => readonly ScannedBlock[],
): void {
  console.log("\n## 収率（E1。候補は、選び直しで読む前の条件を満たしたもの）");
  console.log(
    "| L | 採った | うち数え上げ | 見た候補 | 当たり | 当たりの割合 | CPU 秒 | 似ていて除いた | 穴の形で除いた |",
  );
  console.log("|---|---|---|---|---|---|---|---|---|");
  for (const [id, selection] of selections) {
    const { smallBoardHits, drawnGroups } = plans.get(id)!;
    const blocks = drawnGroups.flatMap(({ group }) => getBlocks(id, group));
    const results = blocks.flatMap((block) => block.results);
    const hitCount = results.filter(
      (result) => typeof result !== "string",
    ).length;
    const seconds =
      blocks.reduce((sum, { milliseconds }) => sum + milliseconds, 0) / 1000;
    console.log(
      `| ${id} | ${selection.chosen.length} | ${smallBoardHits.length} | ${results.length} | ${hitCount} | ${formatNumber(hitCount / Math.max(results.length, 1))} | ${seconds.toFixed(0)} | ${selection.tooCloseCount} | ${selection.crowdedLayoutCount} |`,
    );
  }
  console.log("\n## 候補が落ちた理由（A1）");
  for (const [id, { drawnGroups }] of plans) {
    const reasons = drawnGroups
      .flatMap(({ group }) => getBlocks(id, group))
      .flatMap(({ results }) => results)
      .filter((result) => typeof result === "string");
    console.log(`- L${id}: ${countBy(reasons, (reason) => reason)}`);
  }
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const sorted = [...values].sort((left, right) => left - right);
  return `${[0.1, 0.5, 0.9].map((ratio) => formatNumber(interpolatedQuantile(sorted, ratio))).join("/")} (${formatNumber(sorted[0]!)}〜${formatNumber(sorted.at(-1)!)})`;
}

function getMedian(values: readonly number[]): number {
  return interpolatedQuantile(
    [...values].sort((left, right) => left - right),
    0.5,
  );
}

function countBy<T>(
  values: readonly T[],
  keyOf: (value: T) => string | number,
): string {
  return countOccurrences(values.map(keyOf), { numeric: true })
    .map(([key, count]) => `${key} ${count}`)
    .join("、");
}

const featureLabels = {
  heaviestStepCost: "重さ",
  totalCost: "合計",
  readingDepth: "深さ",
  deepStepCount: "深い読み",
  hiddenPressCount: "固まりとの差",
  entryCount: "入口",
  minimumPressCount: "押す数",
  stepCount: "段の数",
  lightCount: "明かり",
  holeCount: "穴",
} as const satisfies Partial<Record<keyof LightsOffDifficultyFeatures, string>>;

const featureKeys = Object.keys(
  featureLabels,
) as (keyof typeof featureLabels)[];

function printFeatureTable(
  groups: readonly (readonly [string, readonly VerifiedProblem[]])[],
): void {
  console.log(
    `| | 件数 | ${featureKeys.map((key) => featureLabels[key]).join(" | ")} |`,
  );
  console.log(`|---|---|${featureKeys.map(() => "---").join("|")}|`);
  for (const [label, problems] of groups) {
    const cells = featureKeys.map((key) =>
      describeDistribution(problems.map(({ features }) => features[key])),
    );
    console.log(`| ${label} | ${problems.length} | ${cells.join(" | ")} |`);
  }
}

function groupProblems(
  problems: readonly VerifiedProblem[],
  labelOf: (problem: VerifiedProblem) => string,
): (readonly [string, readonly VerifiedProblem[]])[] {
  return [...Map.groupBy(problems, labelOf)].sort(([left], [right]) =>
    left.localeCompare(right, "en", { numeric: true }),
  );
}

function groupByLevel(problems: readonly VerifiedProblem[]) {
  return groupProblems(problems, ({ difficulty }) => `L${difficulty}`);
}

function printCorrelations(problems: readonly VerifiedProblem[]): void {
  const pairs = [
    ["heaviestStepCost", "minimumPressCount"],
    ["totalCost", "minimumPressCount"],
    ["heaviestStepCost", "hiddenPressCount"],
    ["heaviestStepCost", "deepStepCount"],
    ["totalCost", "lightCount"],
  ] as const;
  console.log("\n## レベルの中の順位相関（A5・B4）");
  console.log(
    `| L | ${pairs.map(([left, right]) => `${featureLabels[left]} × ${featureLabels[right]}`).join(" | ")} |`,
  );
  console.log(`|---|${pairs.map(() => "---").join("|")}|`);
  for (const [label, group] of groupByLevel(problems)) {
    const cells = pairs.map(([left, right]) => {
      const correlation = correlateRanks(
        group.map(({ features }) => features[left]),
        group.map(({ features }) => features[right]),
      );
      return Number.isNaN(correlation) ? "-" : correlation.toFixed(2);
    });
    console.log(`| ${label} | ${cells.join(" | ")} |`);
  }
  const sizeCorrelation = correlateRanks(
    problems.map(({ features }) => features.size),
    problems.map(({ difficulty }) => Number(difficulty)),
  );
  console.log(
    `盤の大きさとレベルの順位相関 ${sizeCorrelation.toFixed(2)}（B2）`,
  );
}

/** 下のレベルの中央値より、重さも合計も軽い問題。 */
function listWeakProblems(
  problems: readonly VerifiedProblem[],
  difficulty: DifficultyLevel,
): VerifiedProblem[] {
  const below = problems.filter(
    (problem) => Number(problem.difficulty) === Number(difficulty) - 1,
  );
  if (below.length === 0) {
    return [];
  }
  const cost = getMedian(
    below.map(({ features }) => features.heaviestStepCost),
  );
  const total = getMedian(below.map(({ features }) => features.totalCost));
  return problems.filter(
    (problem) =>
      problem.difficulty === difficulty &&
      problem.features.heaviestStepCost < cost &&
      problem.features.totalCost < total,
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

/** 特徴の中央値にいちばん近い問題。 */
function findTypicalProblem(
  problems: readonly VerifiedProblem[],
): VerifiedProblem | undefined {
  const scales = featureKeys.map((key) => {
    const values = problems
      .map(({ features }) => features[key])
      .sort((left, right) => left - right);
    const spread =
      interpolatedQuantile(values, 0.9) - interpolatedQuantile(values, 0.1);
    return {
      key,
      median: interpolatedQuantile(values, 0.5),
      spread: spread || 1,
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

function describeProblem({
  difficulty,
  entry,
  features,
  steps,
}: VerifiedProblem): string {
  const problemId = createProblemId(toLightsOffPooledProblem(entry).identity);
  const trail = steps
    .map(({ depth, cost, pressedCells }) => {
      const cells = pressedCells.map(
        (cellIndex) =>
          `${Math.floor(cellIndex / features.size) + 1}-${(cellIndex % features.size) + 1}`,
      );
      return `${depth}手先・重さ${cost}で ${cells.join(" ")}`;
    })
    .join(" → ");
  return `L${difficulty} ${features.size}×${features.size} 穴${features.holeCount} 押す数${features.minimumPressCount} 重さ${features.heaviestStepCost} 合計${features.totalCost} 差${features.hiddenPressCount} /puzzles/lights-off/play/${problemId}\n    答え ${entry[0]}\n    ${trail}`;
}

function printNotableProblems(problems: readonly VerifiedProblem[]): void {
  function weigh({ features }: VerifiedProblem): number {
    return features.totalCost + features.heaviestStepCost;
  }
  function ofLevel(difficulty: DifficultyLevel): VerifiedProblem[] {
    return problems.filter((problem) => problem.difficulty === difficulty);
  }
  /** 盤の大きさと押す数が同じで、隣のレベルに分かれた対。 */
  const boundaries = [
    [5, 5, "1", "2"],
    [6, 6, "2", "3"],
    [7, 8, "3", "4"],
    [7, 9, "4", "5"],
  ] as const;
  const notable = [
    ...difficultyLevels.flatMap(({ id }) => [
      [`L${id} 代表`, findTypicalProblem(ofLevel(id))] as const,
      [`L${id} 最も軽い`, findSmallest(ofLevel(id), weigh)] as const,
      [
        `L${id} 最も重い`,
        findSmallest(ofLevel(id), (problem) => -weigh(problem)),
      ] as const,
    ]),
    ...boundaries.flatMap(([size, pressCount, ...levels]) =>
      levels.map(
        (level) =>
          [
            `境界 ${size}×${size} 押す数${pressCount} L${level}`,
            findTypicalProblem(
              ofLevel(level).filter(
                ({ features }) =>
                  features.size === size &&
                  features.minimumPressCount === pressCount,
              ),
            ),
          ] as const,
      ),
    ),
    [
      "異常 L5 明かりが押す数のわりに最も少ない",
      findSmallest(
        ofLevel("5"),
        ({ features }) => features.lightCount / features.minimumPressCount,
      ),
    ] as const,
  ];
  console.log("\n## 代表・境界・異常な問題（行-列で押すマスを書く）");
  for (const [label, problem] of notable) {
    console.log(`- ${label}: ${problem ? describeProblem(problem) : "無し"}`);
  }
}

/** 似た問題・穴の形・組・並びを、作った途中の結果を使わず、問題集の並びから数え直す。 */
function verifyLevelRules(
  difficulty: DifficultyLevel,
  problems: readonly VerifiedProblem[],
  failures: string[],
): void {
  const candidates = problems.map(({ entry, features }) =>
    toPoolCandidate({ entry, lightCount: features.lightCount }),
  );
  const groupKeys = new Set(
    listLightsOffPoolGroups(difficulty).map(getLightsOffGroupKey),
  );
  let similarCount = 0;
  let sameDirectionCount = 0;
  let recentlySimilarCount = 0;
  let lookalikeNeighborCount = 0;
  let recentLayoutCount = 0;
  candidates.forEach((candidate, index) => {
    if (!groupKeys.has(candidate.groupKey)) {
      failures.push(
        `L${difficulty} ${candidate.encodedSolution}: 割り当ての無い組`,
      );
    }
    const similarIndices = candidates
      .slice(0, index)
      .flatMap((other, otherIndex) => {
        if (areLightsOffProblemsTooClose(candidate, other)) {
          failures.push(
            `L${difficulty} ${candidate.encodedSolution} と ${other.encodedSolution}: 答えが近い`,
          );
        }
        return areLightsOffProblemsSimilar(candidate, other)
          ? [otherIndex]
          : [];
      });
    similarCount += similarIndices.length;
    sameDirectionCount += similarIndices.filter(
      (otherIndex) =>
        listCells(candidate.solution ^ candidates[otherIndex]!.solution)
          .length <= 2,
    ).length;
    recentlySimilarCount += similarIndices.some(
      (otherIndex) => index - otherIndex <= LIGHTS_OFF_SIMILAR_PROBLEM_GAP,
    )
      ? 1
      : 0;
    const previous = candidates[index - 1];
    lookalikeNeighborCount +=
      previous !== undefined &&
      previous.size === candidate.size &&
      Math.abs(previous.lightCount - candidate.lightCount) <= 1
        ? 1
        : 0;
    recentLayoutCount +=
      candidate.layoutKey !== null &&
      candidates
        .slice(Math.max(0, index - LIGHTS_OFF_SAME_LAYOUT_GAP), index)
        .some(({ layoutKey }) => layoutKey === candidate.layoutKey)
        ? 1
        : 0;
  });
  const layoutUses = [
    ...Map.groupBy(
      candidates.filter(({ layoutKey }) => layoutKey !== null),
      ({ layoutKey }) => layoutKey,
    ).values(),
  ].map((uses) => uses.length);
  const mostLayoutUses = Math.max(0, ...layoutUses);
  if (mostLayoutUses > LIGHTS_OFF_LAYOUT_USE_LIMIT) {
    failures.push(`L${difficulty}: 同じ穴の形が ${mostLayoutUses} 問ある`);
  }
  const heavyTotalCost = getHeavyTotalCost(candidates);
  let heavyRun = 0;
  let longestHeavyRun = 0;
  for (const { totalCost } of candidates) {
    heavyRun = totalCost >= heavyTotalCost ? heavyRun + 1 : 0;
    longestHeavyRun = Math.max(longestHeavyRun, heavyRun);
  }
  console.log(
    `- L${difficulty}: 押すマスの1つがどこかへ動いただけの組 ${similarCount}（同じ向き ${sameDirectionCount}）、直前の${LIGHTS_OFF_SIMILAR_PROBLEM_GAP}問に似た問題がある ${recentlySimilarCount}、隣と大きさが同じで明かりの差が1以下 ${lookalikeNeighborCount}、直前の${LIGHTS_OFF_SAME_LAYOUT_GAP}問に同じ穴の形 ${recentLayoutCount}、重い問題の最長の連続 ${longestHeavyRun}、穴の形 ${layoutUses.length}種類（1つの形の最多 ${mostLayoutUses}問）`,
  );
  console.log(
    `  組: ${countBy(candidates, ({ groupKey }) => groupKey)}（大きさ-穴-押す数）`,
  );
}

async function verifyPool(): Promise<void> {
  const startedAt = performance.now();
  const jobs = difficultyLevels.flatMap(({ id }) =>
    listLightsOffPoolEntries(id).map(
      (entry): VerificationJob => ({ difficulty: id, entry }),
    ),
  );
  const results = await workers.runInProcesses(
    "verifyEntry",
    jobs,
    options.readPositiveInteger("jobs", 4),
  );
  const failures = results.flatMap((result) => result.failures);
  const problems = results.flatMap(({ problem }) => problem ?? []);
  const problemIds = jobs.map(({ entry }) =>
    createProblemId(toLightsOffPooledProblem(entry).identity),
  );
  if (new Set(problemIds).size !== problemIds.length) {
    failures.push("同じ問題 ID が2つ以上ある");
  }

  console.log("## 似た問題・穴の形・並び（E2・E3）");
  for (const { id } of difficultyLevels) {
    verifyLevelRules(
      id,
      problems.filter(({ difficulty }) => difficulty === id),
      failures,
    );
  }
  console.log("\n## 特徴（10/50/90 と最小〜最大。B1・B3・B5・C1・C3）");
  printFeatureTable(groupByLevel(problems));
  console.log("\n## 同じ大きさでの隣のレベル（B2・C2）");
  printFeatureTable(
    groupProblems(
      problems,
      ({ difficulty, features }) =>
        `L${difficulty} ${features.size}×${features.size}`,
    ),
  );
  console.log("\n## 押す数をそろえた、重さ / 合計の中央値（A5）");
  for (const [pressCount, group] of groupProblems(problems, ({ features }) =>
    String(features.minimumPressCount),
  )) {
    const cells = groupByLevel(group).map(
      ([label, own]) =>
        `${label} ${getMedian(own.map(({ features }) => features.heaviestStepCost))}/${getMedian(own.map(({ features }) => features.totalCost))}（${own.length}問）`,
    );
    console.log(`- ${pressCount}: ${cells.join("、")}`);
  }
  printCorrelations(problems);
  console.log("\n## 下のレベルの中央値より、重さも合計も軽い問題（C1）");
  for (const { id } of difficultyLevels) {
    console.log(`- L${id}: ${listWeakProblems(problems, id).length}`);
  }
  printNotableProblems(problems);

  const json = readFileSync(outputPath);
  console.log(
    `\n問題集: ${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト（E4）`,
  );
  const selectionTimes = jobs.map(({ difficulty }, index) => {
    const selectedAt = performance.now();
    selectLightsOffProblemById(difficulty, problemIds[index]!);
    return performance.now() - selectedAt;
  });
  console.log(`選んで復元する時間: ${describeDistribution(selectionTimes)} ms`);
  console.log(`確かめた時間 ${formatSeconds(startedAt)}`);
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
