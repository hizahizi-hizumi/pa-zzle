/**
 * ビルディングパズルの同梱の問題集を、本番の読むモデル・分類と素朴な解き方で測る。
 * レベルの分かれ方・帯の中のばらつき・解く手順の重なり・作業量との重なり・押し切れる割合と、試遊に渡す代表・境界・最も弱い・最も強い問題を出す。
 *
 *   bun run --cwd problem-pools analyze skyscrapers [--trials <n>]
 */

import { createProblemId, type ProblemId } from "@pa-zzle/shared/problem-id";
import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";
import { createProblemSeededRandom } from "@/games/problem-seed";
import { assessSkyscrapersDifficulty } from "@/games/skyscrapers/difficulty";
import {
  measureIdleLineRatio,
  SKYSCRAPERS_CROSS_CHECK_ROUNDS,
  SKYSCRAPERS_WEIGHT_LIMIT,
  type SkyscrapersReadingFeatures,
  solveSkyscrapersByReading,
} from "@/games/skyscrapers/problem/difficulty-analysis";
import { readSkyscrapers } from "@/games/skyscrapers/problem/generation/read-model";
import type { ClueNumbers } from "@/games/skyscrapers/problem/generation/reading-board";
import {
  orientations,
  turnClues,
} from "@/games/skyscrapers/problem/generation/symmetry";
import {
  type TrialReader,
  traceSkyscrapersTrialSolve,
} from "@/games/skyscrapers/problem/generation/trial-solver";
import {
  listSkyscrapersPoolEntries,
  toSkyscrapersPoolIdentity,
} from "@/games/skyscrapers/problem/problem-pool";

const defaultTrialCount = 5;
const trialReaders: readonly TrialReader[] = ["colors-only", "basic", "light"];
/** 向きの感度は、この間隔で選んだ問題だけで測る。 */
const ORIENTATION_SAMPLE_INTERVAL = 5;

type TrialRate = { withinRebuild: number; withoutDemolition: number };

type AnalyzedProblem = {
  level: DifficultyLevel;
  problemId: ProblemId;
  clues: ClueNumbers;
  features: SkyscrapersReadingFeatures & {
    buildingCount: number;
    clueCount: number;
    oneClueCount: number;
  };
  trials: Record<TrialReader, TrialRate>;
};

type FeatureName = keyof AnalyzedProblem["features"];

const reportedFeatures = [
  "weight",
  "heavyStallCount",
  "patternStallCount",
  "eliminationDepth",
  "crossCheckCount",
  "stallCount",
  "entryRatio",
  "idleLineRatio",
  "lastClueOpenRatio",
  "clueCount",
  "oneClueCount",
] as const satisfies readonly FeatureName[];

function readTrialCount(): number {
  const index = process.argv.indexOf("--trials");
  return index < 0 ? defaultTrialCount : Number(process.argv[index + 1]);
}

function measureTrials(
  clues: ClueNumbers,
  reader: TrialReader,
  trialCount: number,
): TrialRate {
  const cellCount = (clues.length / 4) ** 2;
  const results = Array.from({ length: trialCount }, (_, trial) =>
    traceSkyscrapersTrialSolve({
      clues,
      reader,
      random: createProblemSeededRandom(
        `trial-${clues.join("")}-${reader}-${trial}`,
      ),
      demolitionLimit: cellCount,
    }),
  );
  const solved = results.filter((result) => result.solved);
  return {
    withinRebuild: solved.length / trialCount,
    withoutDemolition:
      solved.filter(({ demolishedCount }) => demolishedCount === 0).length /
      trialCount,
  };
}

/** 突き合わせの要否が違うレベルどうしでも比べられるよう、どの問題も同じ重さの上限で数える。 */
function measureComparableIdleLineRatio(clues: ClueNumbers): number {
  const { stalls } = readSkyscrapers(
    clues,
    {
      weightLimit: SKYSCRAPERS_WEIGHT_LIMIT,
      crossCheckRounds: SKYSCRAPERS_CROSS_CHECK_ROUNDS,
    },
    "patterns",
  );
  return measureIdleLineRatio(stalls);
}

function analyzeLevel(
  level: DifficultyLevel,
  trialCount: number,
): AnalyzedProblem[] {
  return listSkyscrapersPoolEntries(level).map((entry) => {
    const clues = Array.from(entry[4], Number);
    const assessment = assessSkyscrapersDifficulty(clues);
    if (assessment.status !== "classified") {
      throw new Error(`Unclassified problem in the pool: ${entry[0]}`);
    }
    return {
      level,
      problemId: createProblemId(toSkyscrapersPoolIdentity(entry)),
      clues,
      features: {
        ...assessment.features,
        idleLineRatio: measureComparableIdleLineRatio(clues),
        buildingCount: assessment.features.size ** 2,
        clueCount: clues.filter((clue) => clue > 0).length,
        oneClueCount: clues.filter((clue) => clue === 1).length,
      },
      trials: Object.fromEntries(
        trialReaders.map((reader) => [
          reader,
          measureTrials(clues, reader, trialCount),
        ]),
      ) as AnalyzedProblem["trials"],
    };
  });
}

function getFeature({ features }: AnalyzedProblem, name: FeatureName): number {
  return Number(features[name] ?? Number.NaN);
}

function pickAt(sorted: readonly number[], ratio: number): number {
  return sorted[Math.round(ratio * (sorted.length - 1))] ?? Number.NaN;
}

/** 最小 ・ 10 / 50 / 90 パーセンタイル ・ 最大。 */
function formatDistribution(values: readonly number[]): string {
  const sorted = values
    .filter((value) => !Number.isNaN(value))
    .toSorted((left, right) => left - right);
  if (sorted.length === 0) {
    return "—";
  }
  const [minimum, low, middle, high, maximum] = [0, 0.1, 0.5, 0.9, 1].map(
    (ratio) => Number(pickAt(sorted, ratio).toFixed(2)),
  );
  return `${minimum} ・ ${low} / ${middle} / ${high} ・ ${maximum}`;
}

function rank(values: readonly number[]): number[] {
  const order = values
    .map((value, index) => ({ value, index }))
    .toSorted((left, right) => left.value - right.value);
  const ranks = values.map(() => 0);
  let first = 0;
  while (first < order.length) {
    let last = first;
    while (order[last + 1]?.value === order[first]!.value) {
      last += 1;
    }
    for (const { index } of order.slice(first, last + 1)) {
      ranks[index] = (first + last) / 2;
    }
    first = last + 1;
  }
  return ranks;
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** 順位相関。どちらかが1つの値しか取らなければ `NaN`。 */
function correlate(left: readonly number[], right: readonly number[]): number {
  const leftRanks = rank(left);
  const rightRanks = rank(right);
  const leftMean = mean(leftRanks);
  const rightMean = mean(rightRanks);
  const covariance = mean(
    leftRanks.map(
      (value, index) => (value - leftMean) * (rightRanks[index]! - rightMean),
    ),
  );
  const leftVariance = mean(leftRanks.map((value) => (value - leftMean) ** 2));
  const rightVariance = mean(
    rightRanks.map((value) => (value - rightMean) ** 2),
  );
  return covariance / Math.sqrt(leftVariance * rightVariance);
}

function correlateFeatures(
  problems: readonly AnalyzedProblem[],
  left: FeatureName,
  right: FeatureName,
): string {
  return correlate(
    problems.map((problem) => getFeature(problem, left)),
    problems.map((problem) => getFeature(problem, right)),
  ).toFixed(2);
}

function formatTrials(
  problems: readonly AnalyzedProblem[],
  reader: TrialReader,
): string {
  const rates = problems.map(({ trials }) => trials[reader]);
  return `${mean(rates.map(({ withinRebuild }) => withinRebuild)).toFixed(2)} / ${mean(rates.map(({ withoutDemolition }) => withoutDemolition)).toFixed(2)}`;
}

function printTable(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): void {
  for (const cells of [headers, headers.map(() => "---"), ...rows]) {
    console.log(`| ${cells.join(" | ")} |`);
  }
}

function groupByBoard(
  problems: readonly AnalyzedProblem[],
): [string, AnalyzedProblem[]][] {
  return [
    ...Map.groupBy(
      problems,
      ({ level, features }) => `L${level} ${features.size}×${features.size}`,
    ),
  ].toSorted(([left], [right]) => left.localeCompare(right));
}

function groupByLevel(
  problems: readonly AnalyzedProblem[],
): [string, AnalyzedProblem[]][] {
  return [...Map.groupBy(problems, ({ level }) => `L${level}`)];
}

function printDistributions(
  title: string,
  groups: readonly (readonly [string, readonly AnalyzedProblem[]])[],
): void {
  console.log(`\n## ${title}（最小 ・ 10 / 50 / 90 パーセンタイル ・ 最大）\n`);
  printTable(
    ["", "問", ...reportedFeatures],
    groups.map(([label, group]) => [
      label,
      String(group.length),
      ...reportedFeatures.map((name) =>
        formatDistribution(group.map((problem) => getFeature(problem, name))),
      ),
    ]),
  );
}

function printCorrelations(problems: readonly AnalyzedProblem[]): void {
  const pairs = [
    ["weight", "heavyStallCount"],
    ["weight", "crossCheckCount"],
    ["weight", "stallCount"],
    ["heavyStallCount", "stallCount"],
    ["clueCount", "stallCount"],
    ["clueCount", "weight"],
  ] as const satisfies readonly (readonly [FeatureName, FeatureName])[];
  console.log("\n## レベルの中の順位相関\n");
  printTable(
    ["", ...pairs.map((pair) => pair.join(" × "))],
    groupByLevel(problems).map(([label, group]) => [
      label,
      ...pairs.map(([left, right]) => correlateFeatures(group, left, right)),
    ]),
  );
  console.log(
    `\nレベルと盤面の一辺: ${correlate(
      problems.map(({ level }) => Number(level)),
      problems.map(({ features }) => features.size),
    ).toFixed(2)}`,
  );
}

function printReadingKinds(problems: readonly AnalyzedProblem[]): void {
  function share(
    group: readonly AnalyzedProblem[],
    includes: (features: SkyscrapersReadingFeatures) => boolean,
  ): string {
    return (
      group.filter(({ features }) => includes(features)).length / group.length
    ).toFixed(2);
  }
  console.log("\n## 要る読みの種類の割合\n");
  printTable(
    [
      "",
      "持ち越し",
      "2回以上の消し重ね",
      "形の読みだけで進む所",
      "重さ7以上の読み",
      "突き合わせ",
    ],
    groupByLevel(problems).map(([label, group]) => [
      label,
      share(group, ({ memolessWeight }) => memolessWeight === null),
      share(group, ({ eliminationDepth }) => (eliminationDepth ?? 0) >= 2),
      share(group, ({ patternStallCount }) => patternStallCount > 0),
      share(group, ({ heavyStallCount }) => heavyStallCount > 0),
      share(group, ({ needsCrossCheck }) => needsCrossCheck),
    ]),
  );
}

/** 手詰まりごとの種類・重さ・未定のマスの数を、解く順に並べたもの。 */
function describeSolvingSteps({ features, clues }: AnalyzedProblem): string {
  const { reading } = solveSkyscrapersByReading(clues, "patterns");
  return [
    features.size,
    ...reading.stalls.map(
      ({ kind, weight, openCellCount }) => `${kind}/${weight}/${openCellCount}`,
    ),
  ].join(" ");
}

function printRepeatedSolvingSteps(problems: readonly AnalyzedProblem[]): void {
  console.log("\n## 解く手順が同じ問題\n");
  printTable(
    ["", "問", "手順の種類", "同じ組の数", "いちばん多い手順の問"],
    groupByBoard(problems).map(([label, group]) => {
      const counts = [...Map.groupBy(group, describeSolvingSteps).values()].map(
        ({ length }) => length,
      );
      return [
        label,
        String(group.length),
        String(counts.length),
        String(
          counts.reduce((sum, count) => sum + (count * (count - 1)) / 2, 0),
        ),
        String(Math.max(...counts)),
      ];
    }),
  );
}

function printTrials(problems: readonly AnalyzedProblem[]): void {
  console.log(
    "\n## 素朴な解き方（一辺の2乗の棟数までの取り下げで解けた割合 / 取り下げ無しで解けた割合）\n",
  );
  printTable(
    ["", ...trialReaders],
    [
      ...groupByLevel(problems),
      ...groupByBoard(problems),
      ...groupByLevel(
        problems.filter(
          ({ features }) =>
            features.size === 7 &&
            features.stallCount >= 12 &&
            features.stallCount <= 16,
        ),
      ).map(
        ([label, group]) =>
          [`${label} 7×7・手詰まり12〜16（${group.length}問）`, group] as const,
      ),
    ].map(([label, group]) => [
      label,
      ...trialReaders.map((reader) => formatTrials(group, reader)),
    ]),
  );
}

function printOrientationSensitivity(
  problems: readonly AnalyzedProblem[],
): void {
  const sampled = problems.filter(
    (_, index) => index % ORIENTATION_SAMPLE_INTERVAL === 0,
  );
  const changed = sampled.filter(({ level, clues }) =>
    orientations.some((orientation) => {
      const assessment = assessSkyscrapersDifficulty(
        turnClues(clues, orientation),
      );
      return (
        assessment.status !== "classified" || assessment.difficulty !== level
      );
    }),
  );
  console.log(
    `\n回転・裏返しでレベルが変わる問題: ${changed.length} / ${sampled.length}`,
  );
}

const strengthFeatures = [
  "crossCheckCount",
  "heavyStallCount",
  "weight",
  "stallCount",
] as const satisfies readonly FeatureName[];

function compareStrength(
  left: AnalyzedProblem,
  right: AnalyzedProblem,
): number {
  return strengthFeatures.reduce(
    (difference, name) =>
      difference || getFeature(left, name) - getFeature(right, name),
    0,
  );
}

/** 重さ・難所・手詰まりの順位が、どれも中央に近い順。 */
function sortByTypicality(
  problems: readonly AnalyzedProblem[],
): AnalyzedProblem[] {
  const ranks = strengthFeatures.map((name) =>
    rank(problems.map((problem) => getFeature(problem, name))),
  );
  const middle = (problems.length - 1) / 2;
  return problems
    .map((problem, index) => ({
      problem,
      distance: ranks.reduce(
        (sum, values) => sum + Math.abs(values[index]! - middle),
        0,
      ),
    }))
    .toSorted((left, right) => left.distance - right.distance)
    .map(({ problem }) => problem);
}

function printNotableProblems(problems: readonly AnalyzedProblem[]): void {
  console.log("\n## 代表・最も弱い・最も強い問題\n");
  printTable(
    ["", "種類", "問題 ID", ...reportedFeatures, "light で解ける割合"],
    groupByBoard(problems).flatMap(([label, group]) => {
      const byStrength = group.toSorted(compareStrength);
      return (
        [
          ["代表", sortByTypicality(group).slice(0, 2)],
          ["最も弱い", byStrength.slice(0, 2)],
          ["最も強い", byStrength.slice(-2)],
        ] as const
      ).flatMap(([kind, picked]) =>
        picked.map((problem) => [
          label,
          kind,
          problem.problemId,
          ...reportedFeatures.map((name) =>
            String(Number(getFeature(problem, name).toFixed(2))),
          ),
          problem.trials.light.withinRebuild.toFixed(2),
        ]),
      );
    }),
  );
}

const trialCount = readTrialCount();
const problems = difficultyLevels.flatMap(({ id }) =>
  analyzeLevel(id, trialCount),
);
printDistributions("レベルごとの分布", groupByLevel(problems));
printDistributions("レベルと盤面ごとの分布", groupByBoard(problems));
printReadingKinds(problems);
printRepeatedSolvingSteps(problems);
printCorrelations(problems);
printTrials(problems);
printOrientationSensitivity(problems);
printNotableProblems(problems);
