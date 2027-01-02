import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createProblemId } from "@pa-zzle/shared/problem-id";
import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";
import { assessLightsOffDifficulty } from "@/games/lights-off/difficulty";
import {
  analyzeLightsOffDifficulty,
  type LightsOffDifficultyFeatures,
} from "@/games/lights-off/problem/difficulty-analysis";
import { toCellSet } from "@/games/lights-off/problem/generation/cell-set";
import type { LightsOffReadingStep } from "@/games/lights-off/problem/generation/human-solver";
import {
  areLightsOffProblemsTooClose,
  arrangeLightsOffPool,
  createLightsOffPoolCandidate,
  pickLightsOffPoolCandidates,
} from "@/games/lights-off/problem/generation/pool-rules";
import { listRowChaseClears } from "@/games/lights-off/problem/generation/row-chase";
import {
  generateLightsOffCandidate,
  type LightsOffCandidateGroup,
  listLightsOffCandidateGroups,
} from "@/games/lights-off/problem/generator";
import { LIGHTS_OFF_GENERATOR_VERSION } from "@/games/lights-off/problem/problem";
import {
  decodeLightsOffSolution,
  encodeLightsOffSolution,
  type LightsOffProblemPool,
  type LightsOffProblemPoolEntry,
  listLightsOffPoolEntries,
  toLightsOffPooledProblem,
} from "@/games/lights-off/problem/problem-pool";
import { selectLightsOffProblemById } from "@/games/lights-off/problem-selection";
import {
  getLightsOffBoardKey,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";
import { countOccurrences } from "../toolkit/counts";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import {
  correlateRanks,
  interpolatedQuantile,
  sortAscending,
} from "../toolkit/statistics";
import { defineWorkers, isWorkerProcess } from "../toolkit/workers";

const defaultPerLevel = 500;
/** レベル3は、先を追う長さが1、2の問題と3、4の問題を合わせるので、2つ分まで採る。 */
const levelScales: Partial<Record<DifficultyLevel, number>> = { "3": 2 };
/** 四角でない盤は、少ない候補で足りる。 */
const defaultCandidatesPerGroup = {
  "every-edge": 100_000,
  "two-chase-starts": 40_000,
} as const;
/** 1つの仕事で調べる候補の数。 */
const candidatesPerBlock = 400;

const usage = `Usage: bun run --cwd problem-pools generate lights-off [options]

盤の形と押す数の組ごとに、候補を番号の順に作ってレベルを調べ、レベルごとに組から1問ずつ順に採る。
同じレベルの問題と、回転・裏返しで重ねて、答えが同じか、押すマスが1つ多いか少ないか、1つが隣へずれただけの候補は除く。
端の段から1段ずつ追うだけで消える候補は除く。

Options:
  --levels <n,n>     作り直すレベル。ほかのレベルは今の問題集のまま残す (default: 全部)
  --per-level <n>    レベルごとの問題数の上限。レベル3だけは、この2倍まで採る (default: ${defaultPerLevel})
  --candidates <n>   1つの組で調べる候補の数 (default: 四角い盤は ${defaultCandidatesPerGroup["every-edge"]}、四角でない盤は ${defaultCandidatesPerGroup["two-chase-starts"]})
  --jobs <n>         並列ワーカー数 (default: 4)
  --verify           生成せず、同梱の問題集の全問を、盤だけから解き直して最短の手数・レベル・読む量と、端の段から追うだけでは消えないことを確かめ、似た問題を数え直し、
                     分布・代表の問題・JSON の大きさ・選択時間を出す`;

const options = readToolOptions(usage, {
  values: ["levels", "per-level", "candidates", "jobs"],
  flags: ["verify"],
});

const outputPath = new URL(
  "../../frontend/src/games/lights-off/problem/problem-pool.json",
  import.meta.url,
);

const targetLevels = new Set(
  options
    .read("levels")
    ?.split(",")
    .map((level) => {
      const found = difficultyLevels.find(({ id }) => id === level);
      if (found === undefined) {
        throw new RangeError(`--levels の「${level}」は無いレベル`);
      }
      return found.id;
    }) ?? difficultyLevels.map(({ id }) => id),
);

type Hit = { difficulty: DifficultyLevel; entry: LightsOffProblemPoolEntry };

type GeneratedHit = Hit & { readingDepth: number };

function scanBlock({
  group,
  firstIndex,
  count,
}: {
  group: LightsOffCandidateGroup;
  firstIndex: number;
  count: number;
}): (GeneratedHit | string)[] {
  return Array.from({ length: count }, (_, order) => {
    const result = generateLightsOffCandidate(group, firstIndex + order);
    if (result.status === "rejected") {
      return result.reason;
    }
    const { difficulty, solution, readingDepth, checkedCellCount } = result;
    return {
      difficulty,
      readingDepth,
      entry: [
        encodeLightsOffSolution({
          board: group.board,
          flags: solution,
        }),
        checkedCellCount,
      ],
    };
  });
}

/** 1問ぶんの、盤だけからの確かめ直し。 */
type VerifiedProblem = {
  difficulty: DifficultyLevel;
  entry: LightsOffProblemPoolEntry;
  features: LightsOffDifficultyFeatures;
  steps: readonly LightsOffReadingStep[];
};

function verifyEntry({ difficulty, entry }: Hit): {
  failures: string[];
  problem: VerifiedProblem | null;
} {
  const label = `L${difficulty} ${entry[0]}`;
  const { problem, minimumPressCount, checkedCellCount } =
    toLightsOffPooledProblem(entry);
  const analysis = analyzeLightsOffDifficulty(problem);
  const assessment = assessLightsOffDifficulty(analysis);
  if (analysis.status !== "analyzed" || assessment.status !== "classified") {
    return { failures: [`${label}: ${assessment.status}`], problem: null };
  }
  const { features, steps, solution } = analysis;
  // レベルの条件の `chaseStartCount` とは別の方法で、四角い盤が1回追うだけでは消えないことを確かめる。
  const clears =
    problem.board.holeCellIndices.length === 0
      ? listRowChaseClears(
          problem.board.size,
          toCellSet(listFlaggedLightsOffCells(problem.initialLights)),
        )
      : [];
  const failures = [
    assessment.difficulty !== difficulty &&
      `${label}: レベルが ${assessment.difficulty}`,
    solution.join() !==
      listFlaggedLightsOffCells(
        decodeLightsOffSolution(entry[0]).flags,
      ).join() && `${label}: 読んだ答えと違う`,
    features.minimumPressCount !== minimumPressCount &&
      `${label}: 最短の手数が ${features.minimumPressCount}`,
    features.checkedCellCount !== checkedCellCount &&
      `${label}: 読む量が ${features.checkedCellCount}`,
    clears.includes(true) && `${label}: 端の段から1回追うだけで消える`,
  ].filter((failure) => failure !== false);
  return { failures, problem: { difficulty, entry, features, steps } };
}

const workers = defineWorkers(import.meta.url, { scanBlock, verifyEntry });

function getGroupKey({
  spread,
  board,
  pressCount,
}: LightsOffCandidateGroup): string {
  return `${spread} ${getLightsOffBoardKey(board)}-${pressCount}`;
}

async function scanGroups(): Promise<Map<string, (GeneratedHit | string)[]>> {
  const groups = new Map(
    difficultyLevels
      .filter(({ id }) => targetLevels.has(id))
      .flatMap(({ id }) => listLightsOffCandidateGroups(id))
      .map((group) => [getGroupKey(group), group]),
  );
  const jobs = [...groups].flatMap(([key, group]) => {
    const candidateCount = options.readPositiveInteger(
      "candidates",
      defaultCandidatesPerGroup[group.spread],
    );
    return Array.from(
      { length: Math.ceil(candidateCount / candidatesPerBlock) },
      (_, block) => {
        const firstIndex = block * candidatesPerBlock;
        return {
          key,
          group,
          firstIndex,
          count: Math.min(candidatesPerBlock, candidateCount - firstIndex),
        };
      },
    );
  });
  const blocks = await workers.runInProcesses(
    "scanBlock",
    jobs,
    options.readPositiveInteger("jobs", 4),
  );
  const results = new Map<string, (GeneratedHit | string)[]>(
    [...groups.keys()].map((key) => [key, []]),
  );
  blocks.forEach((block, index) => {
    results.get(jobs[index]!.key)!.push(...block);
  });
  return results;
}

async function generatePool(): Promise<void> {
  const startedAt = performance.now();
  const perLevel = options.readPositiveInteger("per-level", defaultPerLevel);
  const resultsByGroup = await scanGroups();

  console.log("## 収率（E1）");
  for (const [key, results] of resultsByGroup) {
    const kinds = results.map((result) =>
      typeof result === "string" ? result : `L${result.difficulty}`,
    );
    console.log(
      `- ${key}（散らし方、大きさと穴の番号-押す数）: ${countBy(kinds)}`,
    );
  }

  function createLevel(
    difficulty: DifficultyLevel,
  ): readonly LightsOffProblemPoolEntry[] {
    if (!targetLevels.has(difficulty)) {
      return listLightsOffPoolEntries(difficulty);
    }
    // 先を長く追う問題は少ないので、分けて順に採り、短い問題に埋もれないようにする。
    const groups = listLightsOffCandidateGroups(difficulty).flatMap((group) => {
      const hits = resultsByGroup
        .get(getGroupKey(group))!
        .filter((result) => typeof result !== "string")
        .filter((hit) => hit.difficulty === difficulty);
      return [
        hits.filter(({ readingDepth }) => readingDepth <= 2),
        hits.filter(({ readingDepth }) => readingDepth > 2),
      ].map((part) => part.map(({ entry }) => entry));
    });
    const entries = new Map(groups.flat().map((entry) => [entry[0], entry]));
    const picked = pickLightsOffPoolCandidates(
      groups.map((group) =>
        group.map(([encodedSolution]) =>
          createLightsOffPoolCandidate(encodedSolution),
        ),
      ),
      perLevel * (levelScales[difficulty] ?? 1),
    );
    console.log(
      `L${difficulty}: ${picked.length} 問（${countBy(picked.map(({ groupKey }) => groupKey))}）`,
    );
    return arrangeLightsOffPool(picked).map(
      ({ encodedSolution }) => entries.get(encodedSolution)!,
    );
  }

  console.log("\n## 採った問題");
  const levels: LightsOffProblemPool["levels"] = {
    "1": createLevel("1"),
    "2": createLevel("2"),
    "3": createLevel("3"),
    "4": createLevel("4"),
    "5": createLevel("5"),
  };
  writeFileSync(
    outputPath,
    formatPoolJson({ generatorVersion: LIGHTS_OFF_GENERATOR_VERSION }, levels),
  );
  console.log(
    `\n作った時間 ${((performance.now() - startedAt) / 1000).toFixed(0)}秒`,
  );
}

function countBy(values: readonly (string | number)[]): string {
  return countOccurrences(values, { numeric: true })
    .map(([key, count]) => `${key} ${count}`)
    .join("、");
}

function getQuantile(values: readonly number[], ratio: number): number {
  return interpolatedQuantile(sortAscending(values), ratio);
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const [low, middle, high, minimum, maximum] = [0.1, 0.5, 0.9, 0, 1].map(
    (ratio) => Number(getQuantile(values, ratio).toFixed(2)),
  );
  return `${low}/${middle}/${high} (${minimum}〜${maximum})`;
}

const featureLabels = {
  readingDepth: "先を追う長さ",
  heaviestStepCellCount: "1段で頭に置くマス",
  checkedCellCount: "確かめるマスの合計",
  stepCount: "段の数",
  minimumPressCount: "押す数",
  lightCount: "明かり",
} as const satisfies Partial<Record<keyof LightsOffDifficultyFeatures, string>>;

const featureKeys = Object.keys(
  featureLabels,
) as (keyof typeof featureLabels)[];

function groupProblems(
  problems: readonly VerifiedProblem[],
  labelOf: (problem: VerifiedProblem) => string,
): (readonly [string, readonly VerifiedProblem[]])[] {
  return [...Map.groupBy(problems, labelOf)].sort(([left], [right]) =>
    left.localeCompare(right, "en", { numeric: true }),
  );
}

function printFeatureTable(
  problems: readonly VerifiedProblem[],
  labelOf: (problem: VerifiedProblem) => string,
): void {
  console.log(
    `| | 件数 | ${featureKeys.map((key) => featureLabels[key]).join(" | ")} |`,
  );
  console.log(`|---|---|${featureKeys.map(() => "---").join("|")}|`);
  for (const [label, group] of groupProblems(problems, labelOf)) {
    const cells = featureKeys.map((key) =>
      describeDistribution(group.map(({ features }) => features[key])),
    );
    console.log(`| ${label} | ${group.length} | ${cells.join(" | ")} |`);
  }
}

/** 特徴の中央値にいちばん近い問題。 */
function findTypicalProblem(
  problems: readonly VerifiedProblem[],
): VerifiedProblem | undefined {
  const scales = featureKeys.map((key) => {
    const values = problems.map(({ features }) => features[key]);
    return {
      key,
      median: getQuantile(values, 0.5),
      spread: getQuantile(values, 0.9) - getQuantile(values, 0.1) || 1,
    };
  });
  const distances = problems.map(({ features }) =>
    scales.reduce(
      (sum, { key, median, spread }) =>
        sum + Math.abs(features[key] - median) / spread,
      0,
    ),
  );
  return problems[distances.indexOf(Math.min(...distances))];
}

function describeProblem({ entry, features, steps }: VerifiedProblem): string {
  const { size, minimumPressCount } = features;
  const problemId = createProblemId(toLightsOffPooledProblem(entry).identity);
  const trail = steps
    .map(({ depth, checkedCellCount, pressedCells }) => {
      const cells = pressedCells.map(
        (cellIndex) =>
          `${Math.floor(cellIndex / size) + 1}-${(cellIndex % size) + 1}`,
      );
      const reading =
        depth === 0 ? "見て" : `${depth}つ先（${checkedCellCount}マス）で`;
      return `${reading} ${cells.join(" ") || "押さないマスだけ"}`;
    })
    .join(" → ");
  return `${size}×${size} 押す数${minimumPressCount} /puzzles/lights-off/play/${problemId}\n    答え ${entry[0]}\n    ${trail}`;
}

function printNotableProblems(problems: readonly VerifiedProblem[]): void {
  /** 盤の大きさと押す数が同じで、隣のレベルに分かれた対。 */
  const boundaries = [
    ["1", "2", 6, 5],
    ["2", "3", 6, 5],
    ["3", "4", 7, 6],
    ["4", "5", 7, 6],
  ] as const;
  const groups = [
    ...difficultyLevels.map(
      ({ id }) =>
        [
          `L${id} 代表`,
          problems.filter(({ difficulty }) => difficulty === id),
        ] as const,
    ),
    ...boundaries.flatMap(([lower, upper, size, pressCount]) =>
      [lower, upper].map(
        (level) =>
          [
            `境界 L${lower}と${upper} の L${level}`,
            problems.filter(
              ({ difficulty, features }) =>
                difficulty === level &&
                features.size === size &&
                features.minimumPressCount === pressCount,
            ),
          ] as const,
      ),
    ),
  ];
  console.log("\n## 代表・境界の問題（行-列で押すマスを書く）");
  for (const [label, group] of groups) {
    const typical = findTypicalProblem(group);
    console.log(`- ${label}: ${typical ? describeProblem(typical) : "無し"}`);
  }
}

function listTooClosePairs(difficulty: DifficultyLevel): string[] {
  const candidates = listLightsOffPoolEntries(difficulty).map(
    ([encodedSolution]) => createLightsOffPoolCandidate(encodedSolution),
  );
  return candidates.flatMap((candidate, index) =>
    candidates
      .slice(0, index)
      .filter((other) => areLightsOffProblemsTooClose(candidate, other))
      .map(
        (other) =>
          `L${difficulty} ${candidate.encodedSolution} と ${other.encodedSolution}: 答えが近い`,
      ),
  );
}

async function verifyPool(): Promise<void> {
  const jobs = difficultyLevels.flatMap(({ id }) =>
    listLightsOffPoolEntries(id).map((entry) => ({ difficulty: id, entry })),
  );
  const results = await workers.runInProcesses(
    "verifyEntry",
    jobs,
    options.readPositiveInteger("jobs", 4),
  );
  const problems = results.flatMap(({ problem }) => problem ?? []);
  const problemIds = jobs.map(({ entry }) =>
    createProblemId(toLightsOffPooledProblem(entry).identity),
  );
  const failures = [
    ...results.flatMap((result) => result.failures),
    ...difficultyLevels.flatMap(({ id }) => listTooClosePairs(id)),
    ...(new Set(problemIds).size === problemIds.length
      ? []
      : ["同じ問題 ID が2つ以上ある"]),
  ];

  console.log("## 特徴（10/50/90 と最小〜最大。B1・B3・C1）");
  printFeatureTable(problems, ({ difficulty }) => `L${difficulty}`);
  console.log("\n## 大きさと押す数をそろえた隣のレベル（A5・B2・C2）");
  printFeatureTable(
    problems,
    ({ difficulty, features }) =>
      `${features.size}×${features.size} 押す数${features.minimumPressCount} L${difficulty}`,
  );
  console.log("\n## レベルの中の、確かめるマスの合計と押す数の順位相関（A5）");
  for (const [label, group] of groupProblems(
    problems,
    ({ difficulty }) => `L${difficulty}`,
  )) {
    const correlation = correlateRanks(
      group.map(({ features }) => features.checkedCellCount),
      group.map(({ features }) => features.minimumPressCount),
    );
    console.log(`- ${label}: ${correlation.toFixed(2)}`);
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
