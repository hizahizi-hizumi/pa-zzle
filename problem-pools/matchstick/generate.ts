import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createProblemId } from "@pa-zzle/shared/problem-id";
import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";
import {
  assessMatchstickDifficulty,
  isSteadyMatchstickLevel,
} from "@/games/matchstick/difficulty";
import {
  analyzeMatchstickDifficulty,
  type MatchstickDifficultyFeatures,
} from "@/games/matchstick/problem/difficulty-analysis";
import {
  createMatchstickPoolCandidate,
  type MatchstickPoolCandidate,
} from "@/games/matchstick/problem/generation/equation-similarity";
import {
  areMatchstickProblemsTooSimilar,
  createExampleMatcher,
  getProblemKey,
  selectMatchstickPool,
} from "@/games/matchstick/problem/generation/pool-selection";
import {
  isCorrectLenientEquation,
  listLenientMatchstickSolutions,
  listReadableMatchstickEquations,
  readLenientMatchstickCell,
} from "@/games/matchstick/problem/generation/readable-equations";
import { canBalanceByDigitCounts } from "@/games/matchstick/problem/generation/reading-model";
import {
  countStickPlacements,
  listTextsByMovingSticks,
} from "@/games/matchstick/problem/generation/stick-moves";
import {
  evaluateMatchstickCandidate,
  listWrongMatchstickEquations,
  type MatchstickCandidateResult,
  type MatchstickEquationPattern,
  matchstickEquationPatterns,
} from "@/games/matchstick/problem/generator";
import { MATCHSTICK_GENERATOR_VERSION } from "@/games/matchstick/problem/problem";
import {
  listMatchstickPoolEntries,
  type MatchstickProblemPoolEntry,
  matchstickProblemFeatureAxes,
  readMatchstickProblemFeatures,
  toMatchstickPooledProblem,
} from "@/games/matchstick/problem/problem-pool";
import { selectMatchstickProblemById } from "@/games/matchstick/problem-selection";
import {
  createMatchstickBoard,
  isCorrectMatchstickEquation,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";
import {
  type MatchstickMoveLimit,
  matchstickMoveLimits,
} from "@/games/matchstick/puzzle/moves";
import {
  matchstickGuideExamples,
  matchstickReservedExamples,
} from "@/games/matchstick/tutorial/guide-examples";
import { countOccurrences } from "../toolkit/counts";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import {
  correlateRanks,
  exceedingQuantile,
  sortAscending,
} from "../toolkit/statistics";
import { defineWorkers, isWorkerProcess } from "../toolkit/workers";

const problemsPerLevel = 500;
/** 式の並びと動かす本数の1組を、いくつの仕事に分けるか。 */
const blocksPerPattern = 8;

const usage = `Usage: bun run --cwd problem-pools generate matchstick [options]

1行に収まる長さの、計算の合わない式を全部調べて、答えが1つだけの問題をレベルに分ける。レベルごとに、似た問題を除き、
字の変わり方や式の並びが偏らないように ${problemsPerLevel} 問を選び、続けて似た問題が出ないように並べる。
チュートリアルと遊び方の例と同じ式は、どのレベルにも入れない。

Options:
  --jobs <n>   並列ワーカー数 (default: 4)
  --verify     生成せず、同梱の問題集の全問を、取る棒と足す場所の組を全部試す別の手順で解き直し、答えが1つだけなこと・
               レベルと計算する式の数が同じこと・似た問題と例の式が無いことを確かめ、分布・代表の問題・JSON の大きさ・
               選択時間を出す`;

const options = readToolOptions(usage, {
  values: ["jobs"],
  flags: ["verify"],
});

const outputPath = new URL(
  "../../frontend/src/games/matchstick/problem/problem-pool.json",
  import.meta.url,
);

type ScanJob = {
  pattern: MatchstickEquationPattern;
  moveLimit: MatchstickMoveLimit;
  block: number;
};

function scanBlock({
  pattern,
  moveLimit,
  block,
}: ScanJob): MatchstickCandidateResult[] {
  return listWrongMatchstickEquations(pattern)
    .filter((_, index) => index % blocksPerPattern === block)
    .map((equation) => evaluateMatchstickCandidate(equation, moveLimit));
}

type PoolJob = {
  difficulty: DifficultyLevel;
  entry: MatchstickProblemPoolEntry;
};

/** 1問ぶんの、始めの式だけからの確かめ直し。 */
type VerifiedProblem = PoolJob & {
  problemId: string;
  features: MatchstickDifficultyFeatures;
  candidate: MatchstickPoolCandidate;
  stickPlacementCount: number;
};

function hasSameValues(
  left: Iterable<string>,
  right: Iterable<string>,
): boolean {
  return [...left].sort().join() === [...right].sort().join();
}

function verifyEntry({ difficulty, entry }: PoolJob): {
  failures: string[];
  problem: VerifiedProblem | null;
} {
  const [startEquation, answerEquation, calculationCount, unfilteredCount] =
    entry;
  const label = `L${difficulty} ${startEquation}`;
  const { problem, identity } = toMatchstickPooledProblem(entry);
  const { startBoard, moveLimit } = problem;
  const analysis = analyzeMatchstickDifficulty(problem);
  const assessment = assessMatchstickDifficulty(analysis);
  if (analysis.status !== "analyzed" || assessment.status !== "classified") {
    return { failures: [`${label}: ${assessment.status}`], problem: null };
  }
  const { features } = analysis;
  const readByMoving = listTextsByMovingSticks(startBoard, moveLimit, (cell) =>
    readMatchstickEquation([cell]),
  ).map((texts) => [...texts].filter((text) => text.split("=").length === 2));
  const lenientSolutions = listTextsByMovingSticks(
    startBoard,
    moveLimit,
    readLenientMatchstickCell,
  ).flatMap((texts) => [...texts].filter(isCorrectLenientEquation));
  const readByCharacters = listReadableMatchstickEquations(
    startEquation,
    moveLimit,
  );
  const failures = [
    readMatchstickEquation(startBoard) !== startEquation &&
      `${label}: 始めの並びが式と違う`,
    !hasSameValues(
      readByMoving.flatMap((equations) =>
        equations.filter(isCorrectMatchstickEquation),
      ),
      [answerEquation],
    ) && `${label}: 棒を動かして正しくなる式が、答えの1つだけでない`,
    !hasSameValues(new Set(lenientSolutions), [answerEquation]) &&
      `${label}: 人がそう読むかもしれない答えが、ほかにある`,
    !hasSameValues(
      new Set(lenientSolutions),
      listLenientMatchstickSolutions(startEquation, moveLimit),
    ) && `${label}: 認めない読み方の数え方が食い違う`,
    readByMoving.some(
      (equations, index) => !hasSameValues(equations, readByCharacters[index]!),
    ) && `${label}: 書ける式の数え方が食い違う`,
    analysis.answerEquation !== answerEquation && `${label}: 答えが違う`,
    assessment.difficulty !== difficulty &&
      `${label}: レベルが ${assessment.difficulty}`,
    !isSteadyMatchstickLevel(features) &&
      `${label}: 数え方を変えるとレベルが変わる`,
    (features.calculationCount !== calculationCount ||
      features.unfilteredCalculationCount !== unfilteredCount) &&
      `${label}: 計算する式の数が違う`,
  ].filter((failure) => failure !== false);
  return {
    failures,
    problem: {
      difficulty,
      entry,
      problemId: createProblemId(identity),
      features,
      candidate: createMatchstickPoolCandidate({
        startEquation,
        answerEquation,
        difficulty,
        features,
        steady: true,
      }),
      stickPlacementCount: countStickPlacements(startBoard, moveLimit),
    },
  };
}

const workers = defineWorkers(import.meta.url, { scanBlock, verifyEntry });

function formatCounts(values: readonly (string | number)[]): string {
  return countOccurrences(values, { numeric: true })
    .map(([value, count]) => `${value} ${count}`)
    .join("、");
}

function toPoolEntry({
  startEquation,
  answerEquation,
  features: { calculationCount, unfilteredCalculationCount },
}: MatchstickPoolCandidate): MatchstickProblemPoolEntry {
  return [
    startEquation,
    answerEquation,
    calculationCount,
    unfilteredCalculationCount,
  ];
}

async function generatePool(): Promise<void> {
  const startedAt = performance.now();
  const jobs = matchstickEquationPatterns.flatMap((pattern) =>
    matchstickMoveLimits.flatMap((moveLimit) =>
      Array.from({ length: blocksPerPattern }, (_, block) => ({
        pattern,
        moveLimit,
        block,
      })),
    ),
  );
  const results = await workers.runInProcesses(
    "scanBlock",
    jobs,
    options.readPositiveInteger("jobs", 4),
  );
  console.log("## 収率（E1。d は数字、. は「＋」か「−」）");
  for (const [key, group] of Map.groupBy(
    results.map((result, index) => ({ result, job: jobs[index]! })),
    ({ job }) => `${job.pattern} ${job.moveLimit}本`,
  )) {
    console.log(
      `- ${key}: ${formatCounts(
        group.flatMap(({ result }) =>
          result.map((evaluated) =>
            evaluated.status === "accepted"
              ? `L${evaluated.candidate.difficulty}`
              : evaluated.reason,
          ),
        ),
      )}`,
    );
  }
  const candidates = results
    .flat()
    .flatMap((result) =>
      result.status === "accepted"
        ? [createMatchstickPoolCandidate(result.candidate)]
        : [],
    );
  const levels = selectMatchstickPool(
    candidates,
    problemsPerLevel,
    matchstickReservedExamples,
  );
  writeFileSync(
    outputPath,
    formatPoolJson(
      { generatorVersion: MATCHSTICK_GENERATOR_VERSION },
      {
        "1": levels["1"].map(toPoolEntry),
        "2": levels["2"].map(toPoolEntry),
        "3": levels["3"].map(toPoolEntry),
        "4": levels["4"].map(toPoolEntry),
        "5": levels["5"].map(toPoolEntry),
      },
    ),
  );
  console.log(
    `\n問題集: ${difficultyLevels.map(({ id }) => `L${id} ${levels[id].length}`).join("、")}`,
  );
  console.log(
    `作った時間 ${((performance.now() - startedAt) / 1000).toFixed(0)}秒`,
  );
}

function formatNumber(value: number): string {
  return String(Number(value.toFixed(2)));
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const sorted = sortAscending(values);
  const [low, middle, high, minimum, maximum] = [0.1, 0.5, 0.9, 0, 1].map(
    (ratio) => formatNumber(exceedingQuantile(sorted, ratio)),
  );
  return `${low}/${middle}/${high}（${minimum}〜${maximum}）`;
}

function describeShares(values: readonly (string | number)[]): string {
  return countOccurrences(values, { numeric: true })
    .map(
      ([value, count]) =>
        `${value} ${((count / values.length) * 100).toFixed(0)}%`,
    )
    .join("、");
}

function measureShare<T>(
  values: readonly T[],
  measure: (value: T) => number,
): string {
  const sum = values.reduce((total, value) => total + measure(value), 0);
  return `${((sum / values.length) * 100).toFixed(0)}%`;
}

function printTable(
  header: readonly string[],
  rows: readonly (readonly string[])[],
): void {
  console.log(`| ${header.join(" | ")} |`);
  console.log(`|${header.map(() => "---|").join("")}`);
  for (const row of rows) {
    console.log(`| ${row.join(" | ")} |`);
  }
}

type Level = readonly VerifiedProblem[];

const distributionRows = {
  計算する式の数: ({ features }) => features.calculationCount,
  十の位で絞らない人の計算する式の数: ({ features }) =>
    features.unfilteredCalculationCount,
  読める式の数: ({ features }) => features.readableEquationCount,
  考えると何倍少ないか: ({ features }) => features.readingGain,
  式の字の数: ({ entry }) => entry[0].length,
} as const satisfies Record<string, (problem: VerifiedProblem) => number>;

const shareRows = {
  変わる字の数: ({ features }) => features.changedCharacterCount,
  記号の変わり方: ({ candidate }) => candidate.operatorChangeKey,
  始めの式のけた数だけで記号が変わると: ({ entry: [startEquation] }) =>
    canBalanceByDigitCounts(startEquation) ? "分からない" : "分かる",
  数字と記号の数: ({ entry: [startEquation] }) => {
    const digitCount = startEquation.replace(/\D/g, "").length;
    return `${digitCount}・${startEquation.length - digitCount}`;
  },
  繰り上がり: ({ candidate }) => (candidate.carries ? "あり" : "なし"),
} as const satisfies Record<
  string,
  (problem: VerifiedProblem) => string | number
>;

function measureHigherShare(
  lower: readonly number[],
  upper: readonly number[],
): string {
  const wins = upper.reduce(
    (total, high) =>
      total +
      lower.reduce(
        (sum, low) => sum + (high > low ? 1 : high === low ? 0.5 : 0),
        0,
      ),
    0,
  );
  return (wins / (lower.length * upper.length)).toFixed(2);
}

function printDistributions(levels: readonly Level[]): void {
  const header = ["量", ...difficultyLevels.map(({ id }) => `L${id}`)];
  console.log("## 分布。10/50/90 パーセンタイル（最小〜最大）（B1・B3・C1）");
  printTable(
    header,
    Object.entries(distributionRows).map(([label, measure]) => [
      label,
      ...levels.map((level) => describeDistribution(level.map(measure))),
    ]),
  );
  console.log("\n## 内訳（B5・E2）");
  printTable(
    header,
    Object.entries(shareRows).map(([label, read]) => [
      label,
      ...levels.map((level) =>
        describeShares(level.map<string | number>(read)),
      ),
    ]),
  );
  console.log(
    "\n## 上のレベルの1問の方が、下のレベルの1問より多い割合（B1。0.5 なら差が無い）",
  );
  printTable(
    ["量", "L1→2", "L2→3", "L3→4", "L4→5"],
    (["計算する式の数", "十の位で絞らない人の計算する式の数"] as const).map(
      (label) => [
        label,
        ...levels
          .slice(1)
          .map((upper, index) =>
            measureHigherShare(
              levels[index]!.map(distributionRows[label]),
              upper.map(distributionRows[label]),
            ),
          ),
      ],
    ),
  );
}

function describeCorrelation(
  left: readonly number[],
  right: readonly number[],
): string {
  return new Set(left).size === 1
    ? "—"
    : correlateRanks(left, right).toFixed(2);
}

function printCorrelations(levels: readonly Level[]): void {
  const problems = levels.flat();
  console.log("\n## 順位相関（A5・B2・B4・C2）");
  console.log(
    `- レベルと式の字の数: ${correlateRanks(
      problems.map(({ difficulty }) => Number(difficulty)),
      problems.map(distributionRows.式の字の数),
    ).toFixed(2)}`,
  );
  printTable(
    ["レベルの中で", ...difficultyLevels.map(({ id }) => `L${id}`)],
    [
      [
        "式の字の数と計算する式の数",
        ...levels.map((level) =>
          describeCorrelation(
            level.map(distributionRows.式の字の数),
            level.map(distributionRows.計算する式の数),
          ),
        ),
      ],
      [
        "変わる字の数と計算する式の数",
        ...levels.map((level) =>
          describeCorrelation(
            level.map(shareRows.変わる字の数),
            level.map(distributionRows.計算する式の数),
          ),
        ),
      ],
    ],
  );
  console.log("\n## 同じ長さの式での、計算する式の数の中央値（B2・C2）");
  printTable(
    ["数字と記号の数", ...difficultyLevels.map(({ id }) => `L${id}`)],
    [...new Set(problems.map(shareRows.数字と記号の数))].sort().map((size) => [
      size,
      ...levels.map((level) => {
        const counts = level
          .filter((problem) => shareRows.数字と記号の数(problem) === size)
          .map(distributionRows.計算する式の数);
        return counts.length === 0
          ? "—"
          : `${formatNumber(exceedingQuantile(sortAscending(counts), 0.5))}（${counts.length}問）`;
      }),
    ]),
  );
}

function printNaivePlay(levels: readonly Level[]): void {
  function chanceWithin(tries: number, choiceCount: number): number {
    return Math.min(1, tries / choiceCount);
  }
  console.log(
    "\n## 同じ手を2度試さず、でたらめな順に試して、その回数までに解ける割合（D1）",
  );
  printTable(
    ["解き方", ...difficultyLevels.map(({ id }) => `L${id}`)],
    [
      [
        "棒を端から動かす。30回",
        ...levels.map((level) =>
          measureShare(level, ({ stickPlacementCount }) =>
            chanceWithin(30, stickPlacementCount),
          ),
        ),
      ],
      ...[10, 30].map((tries) => [
        `読める式だけを試す。${tries}回`,
        ...levels.map((level) =>
          measureShare(level, ({ features }) =>
            chanceWithin(tries, features.readableEquationCount),
          ),
        ),
      ]),
    ],
  );
}

function printProblemFeatures(levels: readonly Level[]): void {
  console.log("\n## 図鑑の特徴の値の割合");
  printTable(
    ["特徴", ...difficultyLevels.map(({ id }) => `L${id}`)],
    matchstickProblemFeatureAxes.map(({ id, getValue }) => [
      id,
      ...levels.map((level) =>
        describeShares(
          level.map(({ entry }) => {
            const value = getValue(
              readMatchstickProblemFeatures(
                toMatchstickPooledProblem(entry).problem,
              ),
            );
            return value.kind === "count" ? value.count : value.kind;
          }),
        ),
      ),
    ]),
  );
}

function describeProblem({
  entry: [startEquation, answerEquation, calculationCount, unfilteredCount],
  features: { changedCharacterCount, readableEquationCount },
  problemId,
}: VerifiedProblem): string {
  return `${startEquation} → ${answerEquation}（変わる字 ${changedCharacterCount}、計算 ${calculationCount} / ${unfilteredCount}、読める式 ${readableEquationCount}） /puzzles/matchstick/play/${problemId}`;
}

/** 2つの回数が、どちらもレベルの真ん中に近い順。 */
function sortByTypicality(level: Level): VerifiedProblem[] {
  const measures = [
    distributionRows.計算する式の数,
    distributionRows.十の位で絞らない人の計算する式の数,
  ];
  const middles = measures.map((measure) =>
    exceedingQuantile(sortAscending(level.map(measure)), 0.5),
  );
  function measureDistance(problem: VerifiedProblem): number {
    return measures.reduce(
      (sum, measure, index) =>
        sum + Math.abs(measure(problem) / middles[index]! - 1),
      0,
    );
  }
  return level.toSorted(
    (left, right) => measureDistance(left) - measureDistance(right),
  );
}

function printNotableProblems(levels: readonly Level[]): void {
  function sortByWeight(level: Level): VerifiedProblem[] {
    function weigh({
      features: { calculationCount, unfilteredCalculationCount },
    }: VerifiedProblem): number {
      return calculationCount + unfilteredCalculationCount;
    }
    return level.toSorted((left, right) => weigh(left) - weigh(right));
  }
  console.log(
    "\n## 代表・端の問題（計算する式の数 / 十の位で絞らない人の計算する式の数）",
  );
  levels.forEach((level, index) => {
    const label = `L${index + 1}`;
    const byWeight = sortByWeight(level);
    for (const problem of sortByTypicality(level).slice(0, 3)) {
      console.log(`- ${label} 代表: ${describeProblem(problem)}`);
    }
    console.log(`- ${label} 軽い: ${describeProblem(byWeight[0]!)}`);
    console.log(`- ${label} 重い: ${describeProblem(byWeight.at(-1)!)}`);
  });
  console.log("\n## 境目の両側で、式の並びが同じ対");
  levels.slice(1).forEach((upper, index) => {
    const lower = sortByWeight(levels[index]!).toReversed();
    const lightest = sortByWeight(upper);
    const shape = lightest.find(({ candidate }) =>
      lower.some((problem) => problem.candidate.shape === candidate.shape),
    )?.candidate.shape;
    for (const problem of [
      lower.find(({ candidate }) => candidate.shape === shape),
      lightest.find(({ candidate }) => candidate.shape === shape),
    ]) {
      if (problem !== undefined) {
        console.log(`- L${problem.difficulty}: ${describeProblem(problem)}`);
      }
    }
  });
}

function listPairs<T>(values: readonly T[]): [T, T][] {
  return values.flatMap((left, index) =>
    values.slice(index + 1).map((right): [T, T] => [left, right]),
  );
}

function listPoolFailures(levels: readonly Level[]): string[] {
  const problems = levels.flat();
  const isExample = createExampleMatcher(matchstickReservedExamples);
  const unclearExamples = Object.values(matchstickGuideExamples).filter(
    ({ startEquation, answerEquation, moveLimit }) => {
      const analysis = analyzeMatchstickDifficulty({
        startBoard: createMatchstickBoard(startEquation),
        moveLimit,
      });
      return (
        analysis.status !== "analyzed" ||
        analysis.answerEquation !== answerEquation
      );
    },
  );
  const problemKeys = problems.map(({ candidate }) => getProblemKey(candidate));
  return [
    ...unclearExamples.map(
      ({ startEquation }) => `例 ${startEquation}: 答えが1つだけでない`,
    ),
    ...levels.flatMap((level, index) =>
      level.length === problemsPerLevel
        ? []
        : [`L${index + 1}: ${level.length} 問しか無い`],
    ),
    ...levels.flatMap((level) =>
      listPairs(level)
        .filter(([left, right]) =>
          areMatchstickProblemsTooSimilar(left.candidate, right.candidate),
        )
        .map(
          ([left, right]) =>
            `L${left.difficulty} ${left.entry[0]} と ${right.entry[0]}: 似ている`,
        ),
    ),
    ...problems
      .filter(({ candidate }) => isExample(candidate))
      .map(({ difficulty, entry }) => `L${difficulty} ${entry[0]}: 例と同じ式`),
    ...countOccurrences(problemKeys)
      .filter(([, count]) => count > 1)
      .map(([key]) => `${key}: 数の順か左右を入れ替えただけの問題がある`),
    ...(new Set(problems.map(({ problemId }) => problemId)).size ===
    problems.length
      ? []
      : ["同じ問題 ID が2つ以上ある"]),
  ];
}

async function verifyPool(): Promise<void> {
  const jobs = difficultyLevels.flatMap(({ id }) =>
    listMatchstickPoolEntries(id).map((entry) => ({ difficulty: id, entry })),
  );
  const results = await workers.runInProcesses(
    "verifyEntry",
    jobs,
    options.readPositiveInteger("jobs", 4),
  );
  const problems = results.flatMap(({ problem }) => problem ?? []);
  const levels = difficultyLevels.map(({ id }) =>
    problems.filter(({ difficulty }) => difficulty === id),
  );
  const failures = [
    ...results.flatMap((result) => result.failures),
    ...listPoolFailures(levels),
  ];

  printDistributions(levels);
  printCorrelations(levels);
  printNaivePlay(levels);
  printProblemFeatures(levels);
  printNotableProblems(levels);

  const json = readFileSync(outputPath);
  console.log(
    `\n問題集: ${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト（E4）`,
  );
  const selectionTimes = problems.map(({ difficulty, problemId }) => {
    const selectedAt = performance.now();
    selectMatchstickProblemById(difficulty, problemId);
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
