import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import {
  findNumberPyramidReadingLevel,
  type NumberPyramidDifficulty,
} from "@/games/number-pyramid/difficulty";
import {
  analyzeNumberPyramidReading,
  listNumberPyramidEnteredCells,
  type NumberPyramidReadingFeatures,
  numberPyramidReadingLimits,
} from "@/games/number-pyramid/problem/difficulty-analysis";
import {
  type NumberPyramidReadingLimits,
  numberPyramidReadingScopes,
} from "@/games/number-pyramid/problem/generation/read-model";
import { mirrorNumberPyramidBoard } from "@/games/number-pyramid/problem/generation/symmetry";
import {
  type NumberPyramidTrial,
  tryNumberPyramidDigits,
} from "@/games/number-pyramid/problem/generation/trial-solver";
import {
  listNumberPyramidPoolEntries,
  type NumberPyramidPooledProblem,
  toNumberPyramidPooledProblem,
} from "@/games/number-pyramid/problem/problem-pool";
import type { NumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import { countOccurrences } from "../toolkit/counts";
import { readToolOptions } from "../toolkit/options";
import {
  correlateEnoughRanks,
  exceedingQuantile,
  sortAscending,
} from "../toolkit/statistics";

const usage = `Usage: bun run --cwd problem-pools analyze number-pyramid

同梱の問題集の、レベルごとの分布、数え方を変えたときのレベルの変わりやすさ、読まずに試す解き方の結果、代表の問題を出す。
「a/b/c」は 10 / 50 / 90 パーセンタイル。`;

readToolOptions(usage, {});

const ascendingDigits = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** 試して戻す回数がこれ以下なら、読まずに押し切れたとみなす。 */
const EASY_TRIAL_COUNT = 3;

type AnalyzedProblem = {
  level: NumberPyramidDifficulty;
  pooled: NumberPyramidPooledProblem;
  clues: NumberPyramidBoard;
  features: NumberPyramidReadingFeatures;
  enteredCellCount: number;
  trials: readonly NumberPyramidTrial[];
};

const problems = difficultyLevels.flatMap(({ id }) =>
  listNumberPyramidPoolEntries(id).map((entry): AnalyzedProblem => {
    const pooled = toNumberPyramidPooledProblem(entry);
    const { clues } = pooled.problem;
    const analysis = analyzeNumberPyramidReading(clues);
    if (analysis.status !== "analyzed") {
      throw new Error(`${entry[0]} cannot be read`);
    }
    return {
      level: id,
      pooled,
      clues,
      features: analysis.features,
      enteredCellCount: listNumberPyramidEnteredCells(clues, analysis.reading)
        .length,
      trials: [ascendingDigits, ascendingDigits.toReversed()].map((digits) =>
        tryNumberPyramidDigits(clues, digits),
      ),
    };
  }),
);

function average(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function getFailedTrialCount({ trials }: AnalyzedProblem): number {
  return average(trials.map(({ failedTrialCount }) => failedTrialCount));
}

function formatPercentiles(values: readonly number[]): string {
  const sorted = sortAscending(values);
  return [0.1, 0.5, 0.9]
    .map((ratio) => exceedingQuantile(sorted, ratio))
    .join("/");
}

function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}

const measures: readonly [string, (problem: AnalyzedProblem) => number][] = [
  ["読みの回数", ({ features }) => features.readingCount],
  ["いちばん多い絞り直し", ({ features }) => features.maximumRoundCount],
  ["いちばん多い並べる通り数", ({ features }) => features.maximumListingCount],
  [
    "いちばん多い当てはめる数（捨てた並びも含む）",
    ({ features }) => features.maximumTriedCount,
  ],
  ["空き", ({ features }) => features.emptyCellCount],
  ["足し引き", ({ features }) => features.sumCount],
  ["始めの足し引き", ({ features }) => features.openingSumCount],
  ["読みの間の最長", ({ features }) => features.longestSumRun],
  ["最後の読みの後", ({ features }) => features.closingSumCount],
  ["手で入れるマス", ({ enteredCellCount }) => enteredCellCount],
  ["手で入れる足し引き", ({ pooled }) => pooled.workload.sumCount],
  ["押す回数", ({ pooled }) => pooled.workload.keyPressCount],
  ["試して戻す回数", getFailedTrialCount],
  [
    "試す解き方で入れる数",
    ({ trials }) => average(trials.map(({ enteredCount }) => enteredCount)),
  ],
];

function printDistribution(
  label: string,
  group: readonly AnalyzedProblem[],
): void {
  console.log(`\n${label}（${group.length} 問）`);
  for (const [name, measure] of measures) {
    const values = group.map(measure);
    console.log(
      `  ${name}: ${formatPercentiles(values)}（${Math.min(...values)}〜${Math.max(...values)}）`,
    );
  }
  const enteredCount = group.reduce(
    (sum, { enteredCellCount }) => sum + enteredCellCount,
    0,
  );
  const sumCount = group.reduce(
    (sum, { pooled }) => sum + pooled.workload.sumCount,
    0,
  );
  const easyCount = group.filter(
    (problem) => getFailedTrialCount(problem) <= EASY_TRIAL_COUNT,
  ).length;
  const kindShares = countOccurrences(
    group.flatMap(({ features }) => features.readingKinds),
  ).map(([kind, count]) => `${kind} ${formatPercent(count / group.length)}`);
  console.log(
    [
      `  手で入れるマスのうち足し引き: ${formatPercent(sumCount / enteredCount)}`,
      `  試して戻す ${EASY_TRIAL_COUNT} 回以下で解ける: ${formatPercent(easyCount / group.length)}`,
      `  要る読みの範囲: ${formatCounts(group.map(({ features }) => features.scope))}`,
      `  現れる読み: ${kindShares.join("・")}`,
      `  空きの置き方: ${new Set(group.map(({ clues }) => JSON.stringify(clues.cells.map((clue) => clue === null)))).size} 種類`,
    ].join("\n"),
  );
}

function formatCounts(values: Iterable<string | number>): string {
  return countOccurrences(values, { numeric: true })
    .map(([value, count]) => `${value}: ${count}`)
    .join("・");
}

function formatCorrelation(
  group: readonly AnalyzedProblem[],
  left: (problem: AnalyzedProblem) => number,
  right: (problem: AnalyzedProblem) => number,
): string {
  return (
    correlateEnoughRanks(group.map(left), group.map(right))?.toFixed(2) ?? "—"
  );
}

function printCorrelations(): void {
  const sameSize = problems.filter(({ features }) => features.baseSize === 5);
  function getLevel({ level }: AnalyzedProblem): number {
    return Number(level);
  }
  console.log(
    [
      "\n順位相関",
      `  レベルと下の段のマスの数: ${formatCorrelation(problems, getLevel, ({ features }) => features.baseSize)}`,
      `  下の段5で、レベルと空き: ${formatCorrelation(sameSize, getLevel, ({ features }) => features.emptyCellCount)}`,
      `  下の段5で、レベルと足し引き: ${formatCorrelation(sameSize, getLevel, ({ features }) => features.sumCount)}`,
      `  要る読みの範囲と読みの回数: ${formatCorrelation(
        problems,
        ({ features }) => numberPyramidReadingScopes.indexOf(features.scope),
        ({ features }) => features.readingCount,
      )}`,
    ].join("\n"),
  );
  for (const [emptyCellCount, group] of [
    ...Map.groupBy(sameSize, ({ features }) => features.emptyCellCount),
  ].sort(([left], [right]) => left - right)) {
    console.log(
      `  下の段5・空き${emptyCellCount} のレベル: ${formatCounts(group.map(({ level }) => level))}`,
    );
  }
}

const readingVariations: readonly [
  string,
  Partial<NumberPyramidReadingLimits>,
][] = [
  ["並べるのは8通りまで", { listingCount: 8 }],
  ["並べるのは20通りまで", { listingCount: 20 }],
  ["絞り直しは3回まで", { roundCount: 3 }],
  ["絞り直しは6回まで", { roundCount: 6 }],
  ["40通り・10回まで", { listingCount: 40, roundCount: 10 }],
  ["絞った候補を忘れる", { remembersCandidates: false }],
  ["1マスだけ残る計算も読みに数える", { calculatesSubstitutions: false }],
  ["隣どうしの和を読まない", { readsNeighborSums: false }],
  [
    "どちらの数え方も変える",
    { calculatesSubstitutions: false, readsNeighborSums: false },
  ],
];

function printVariations(): void {
  function printChange(
    name: string,
    read: (problem: AnalyzedProblem) => NumberPyramidDifficulty | null,
  ): void {
    const changed = problems.filter(
      (problem) => read(problem) !== problem.level,
    );
    console.log(
      `  ${name}: ${formatPercent(changed.length / problems.length)}（${formatCounts(changed.map(({ level }) => `L${level}`)) || "なし"}）`,
    );
  }
  function readLevel(
    clues: NumberPyramidBoard,
    limits: NumberPyramidReadingLimits,
  ): NumberPyramidDifficulty | null {
    const analysis = analyzeNumberPyramidReading(clues, limits);
    return analysis.status === "analyzed"
      ? findNumberPyramidReadingLevel(analysis.features)
      : null;
  }
  console.log("\n数え方を変えるとレベルが変わる問題");
  for (const [name, change] of readingVariations) {
    printChange(name, ({ clues }) =>
      readLevel(clues, { ...numberPyramidReadingLimits, ...change }),
    );
  }
  printChange("左右を裏返す", ({ clues }) =>
    readLevel(mirrorNumberPyramidBoard(clues), numberPyramidReadingLimits),
  );
}

function printExamples(
  level: NumberPyramidDifficulty,
  group: readonly AnalyzedProblem[],
): void {
  const sorted = group.toSorted(
    (left, right) =>
      getFailedTrialCount(left) - getFailedTrialCount(right) ||
      left.features.sumCount - right.features.sumCount,
  );
  const examples = [
    ["代表", sorted[Math.floor(sorted.length / 2)]],
    ["いちばん押し切りやすい", sorted[0]],
    ["いちばん押し切りにくい", sorted.at(-1)],
  ] as const;
  for (const [name, problem] of examples) {
    if (problem) {
      const { identity } = problem.pooled;
      console.log(
        `  L${level} ${name}: ${createProblemId(identity)} ${identity.seed} 読み${problem.features.readingCount} 空き${problem.features.emptyCellCount} 足し引き${problem.features.sumCount} 試して戻す${getFailedTrialCount(problem)}`,
      );
    }
  }
}

const problemsByLevel = Map.groupBy(problems, ({ level }) => level);

for (const [level, group] of problemsByLevel) {
  printDistribution(`L${level}`, group);
  const bySize = Map.groupBy(group, ({ features }) => features.baseSize);
  for (const [baseSize, sized] of bySize.size > 1 ? bySize : []) {
    printDistribution(`L${level} 下の段${baseSize}`, sized);
  }
}
printCorrelations();
printVariations();
console.log("\n遊んで確かめる問題");
for (const [level, group] of problemsByLevel) {
  printExamples(level, group);
}
