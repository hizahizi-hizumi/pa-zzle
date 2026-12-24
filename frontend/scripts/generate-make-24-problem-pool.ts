import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { difficultyLevels } from "@/games/difficulty";
import {
  assessMake24Difficulty,
  type Make24Difficulty,
} from "@/games/make-24/difficulty";
import {
  analyzeMake24Difficulty,
  type Make24DifficultyAnalysis,
  summarizeMake24Ways,
} from "@/games/make-24/problem/difficulty-analysis";
import {
  combineMake24Ways,
  createMake24NumberWay,
  getMake24WayKey,
  listMake24Ways,
  type Make24Way,
} from "@/games/make-24/problem/generation/answer-ways";
import {
  findEasiestMake24Way,
  type Make24EasiestWay,
} from "@/games/make-24/problem/generation/easiest-way";
import {
  findLightestMake24Path,
  hasMake24CommonFactor,
  hasMake24NestedProduct,
  isMake24DividedProduct,
  isMake24Overshoot,
  isMake24RealProduct,
  listMake24NodesWithin,
} from "@/games/make-24/problem/generation/form-stage";
import {
  type Make24SweepPolicy,
  measureMake24RandomPlayChance,
  sweepMake24,
} from "@/games/make-24/problem/generation/naive-play";
import {
  arrangeMake24PoolLevel,
  countMake24OrderClashes,
  getMake24WayLook,
  make24PoolMaximumCounts,
} from "@/games/make-24/problem/generation/pool-arrangement";
import {
  assertMake24Problem,
  createMake24ProblemIdentity,
  MAKE_24_GENERATOR_VERSION,
  MAKE_24_MAXIMUM_NUMBER,
  type Make24Problem,
  measureMake24AverageFirstCalculationMisses,
} from "@/games/make-24/problem/problem";
import {
  listMake24PoolEntries,
  listMake24PoolProblemIds,
  type Make24ProblemPoolEntry,
  toMake24PooledProblem,
} from "@/games/make-24/problem/problem-pool";
import { selectMake24ProblemForDifficulty } from "@/games/make-24/problem-selection";
import {
  createMake24Cards,
  listRemainingMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import type { Make24Expression } from "@/games/make-24/puzzle/expression";
import { make24Operators } from "@/games/make-24/puzzle/operator";
import {
  isLastMake24CardLeft,
  isMake24Solved,
} from "@/games/make-24/puzzle/rules";
import { combineMake24Cards } from "@/games/make-24/puzzle/transitions";
import { make24GuideExampleProblems } from "@/games/make-24/tutorial/guide-examples";
import { createProblemSeededRandom } from "@/games/problem-seed";

const naiveTrialsPerProblem = 10;

const usage = `Usage: bun run generate:make-24-pool -- [options]

1〜${MAKE_24_MAXIMUM_NUMBER} の4つの数の組を全部並べて分析・分類し、レベルごとに、打ち消す数だけが違う問題を1問ずつに減らして、
続けて似た問題が出ないように並べる。L1 は、式の形と最後の計算の種類を巡って選ぶ。乱数は並びを決める seed だけに使う。

Options:
  --verify     生成せず、1〜${MAKE_24_MAXIMUM_NUMBER} の全部の組を、2つの数を1つずつまとめる順を全部たどる別の手順で分析し直し、問題集の全問が24を作れること・レベルと
               作業の量が同じこと・同じ問題や似た問題が無いこと・遊び方とチュートリアルの例が無いこと・出せる問題の
               漏れが無いことを確かめ、分布と JSON の大きさと選択時間を出す
  --naive <n>  --verify と一緒に使う。各レベル n 問に素朴な解き方を当てる（検査 D1）`;

const outputPath = new URL(
  "../src/games/make-24/problem/problem-pool.json",
  import.meta.url,
);

function listEveryProblem(): Make24Problem[] {
  const numbers = Array.from(
    { length: MAKE_24_MAXIMUM_NUMBER },
    (_, index) => index + 1,
  );
  function atLeast(minimum: number): number[] {
    return numbers.filter((number) => number >= minimum);
  }
  return numbers.flatMap((first) =>
    atLeast(first).flatMap((second) =>
      atLeast(second).flatMap((third) =>
        atLeast(third).map((fourth) => ({
          numbers: [first, second, third, fourth],
        })),
      ),
    ),
  );
}

function describeOutcome(analysis: Make24DifficultyAnalysis): string {
  const assessment = assessMake24Difficulty(analysis);
  switch (assessment.status) {
    case "classified":
      return assessment.difficulty;
    case "out-of-range":
      return assessment.reason;
    case "invalid":
      return assessment.status;
  }
}

function formatNumbers(problem: Make24Problem): string {
  return createMake24ProblemIdentity(problem).seed;
}

function toPoolEntry(
  { numbers }: Make24Problem,
  analysis: Make24DifficultyAnalysis,
): Make24ProblemPoolEntry {
  if (analysis.status !== "analyzed") {
    throw new Error("Only analyzed problems can be pooled");
  }
  const {
    formStage,
    reachableFirstCalculationCount,
    firstCalculationCount,
    writtenTokenCount,
  } = analysis.features;
  return [
    ...numbers,
    formStage,
    reachableFirstCalculationCount,
    firstCalculationCount,
    writtenTokenCount,
  ] as unknown as Make24ProblemPoolEntry;
}

function formatPoolJson(
  entriesByLevel: ReadonlyMap<
    Make24Difficulty,
    readonly Make24ProblemPoolEntry[]
  >,
): string {
  const levels = [...entriesByLevel].map(
    ([difficulty, entries]) =>
      `    "${difficulty}": [\n${entries
        .map((entry) => `      ${JSON.stringify(entry)}`)
        .join(",\n")}\n    ]`,
  );
  return `{\n  "generatorVersion": "${MAKE_24_GENERATOR_VERSION}",\n  "levels": {\n${levels.join(",\n")}\n  }\n}\n`;
}

function countBy(values: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([value, count]) => `${value} ${count}`)
    .join("、");
}

function generatePool(): void {
  const startedAt = performance.now();
  const analyzed = listEveryProblem().map((problem) => {
    const analysis = analyzeMake24Difficulty(problem);
    return { problem, analysis, outcome: describeOutcome(analysis) };
  });
  const entriesByLevel = new Map(
    difficultyLevels.map(({ id }) => {
      const candidates = analyzed
        .filter(({ outcome }) => outcome === id)
        .map(({ problem, analysis }) => ({
          numbers: problem.numbers,
          easiestWay: getEasiestWay(listMake24Ways(problem.numbers)).way,
          entry: toPoolEntry(problem, analysis),
        }));
      return [
        id,
        arrangeMake24PoolLevel(candidates, id).map(({ entry }) => entry),
      ] as const;
    }),
  );
  writeFileSync(outputPath, formatPoolJson(entriesByLevel));
  console.log(
    `組 ${analyzed.length}: ${countBy(analyzed.map(({ outcome }) => outcome))}`,
  );
  console.log(
    `問題集: ${[...entriesByLevel].map(([id, entries]) => `L${id} ${entries.length}`).join("、")}`,
  );
  console.log(`${((performance.now() - startedAt) / 1000).toFixed(1)}秒`);
}

function getEasiestWay(ways: readonly Make24Way[]): Make24EasiestWay {
  const easiest = findEasiestMake24Way(ways);
  if (!easiest) {
    throw new Error("Make 24 problem must have a way");
  }
  return easiest;
}

function listPlayedMoves(cards: Make24Cards): Make24Cards[] {
  return cards.flatMap((_, firstIndex) =>
    cards.flatMap((_, secondIndex) =>
      make24Operators.flatMap((operator) => {
        const result = combineMake24Cards(cards, {
          firstIndex,
          operator,
          secondIndex,
        });
        return result.status === "combined" ? [result.cards] : [];
      }),
    ),
  );
}

function listSolvedCards(cards: Make24Cards): Make24Cards[] {
  if (isLastMake24CardLeft(cards)) {
    return isMake24Solved(cards) ? [cards] : [];
  }
  return listPlayedMoves(cards).flatMap(listSolvedCards);
}

function readPlayedWay(expression: Make24Expression): Make24Way {
  if (expression.kind === "number") {
    return createMake24NumberWay(expression.value);
  }
  const way = combineMake24Ways(
    readPlayedWay(expression.left),
    expression.operator,
    readPlayedWay(expression.right),
  );
  if (!way) {
    throw new Error("Played expression must not divide by zero");
  }
  return way;
}

function formatRemainingNumbers(cards: Make24Cards): string {
  return listRemainingMake24Cards(cards)
    .map(({ value }) => `${value.numerator}/${value.denominator}`)
    .sort()
    .join();
}

type PlayedAnalysis = {
  ways: Make24Way[];
  analysis: Make24DifficultyAnalysis;
};

/** 2つの数を1つの値にまとめる規則で全部の順をたどり、24になった式と、最初の計算ごとに24へ届くかを集める。 */
function analyzeByPlaying({ numbers }: Make24Problem): PlayedAnalysis {
  const firstMoves = listPlayedMoves(createMake24Cards(numbers)).map(
    (cards) => ({
      remainingNumbers: formatRemainingNumbers(cards),
      solvedCards: listSolvedCards(cards),
    }),
  );
  const reachesByNumbers = new Map(
    firstMoves.map(({ remainingNumbers, solvedCards }) => [
      remainingNumbers,
      solvedCards.length > 0,
    ]),
  );
  const waysByKey = new Map(
    firstMoves
      .flatMap(({ solvedCards }) => solvedCards)
      .flatMap(listRemainingMake24Cards)
      .map(({ expression }) => {
        const way = readPlayedWay(expression);
        return [getMake24WayKey(way), way];
      }),
  );
  const ways = [...waysByKey.values()];
  return {
    ways,
    analysis: summarizeMake24Ways(numbers, ways, {
      reachableFirstCalculationCount: [...reachesByNumbers.values()].filter(
        (reaches) => reaches,
      ).length,
      firstCalculationCount: reachesByNumbers.size,
    }),
  };
}

function quantile(sorted: readonly number[], ratio: number): number {
  return (
    sorted[Math.min(sorted.length - 1, Math.floor(ratio * sorted.length))] ??
    Number.NaN
  );
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const sorted = [...values].sort((left, right) => left - right);
  const [low, middle, high, minimum, maximum] = [0.1, 0.5, 0.9, 0, 1].map(
    (ratio) => formatNumber(quantile(sorted, ratio)),
  );
  return `${low} / ${middle} / ${high}（${minimum}〜${maximum}）`;
}

function formatShare(count: number, total: number): string {
  return `${Math.round((count / total) * 100)}%`;
}

/** いちばん気づきやすい作り方で使う考え方。1つの作り方が2つ以上に当たることがある。 */
const ideaTests = {
  "掛けた数を使わない（足し引きだけ）": (way) =>
    !listMake24NodesWithin(way.node).some(isMake24RealProduct),
  行き過ぎて引く: (way) =>
    listMake24NodesWithin(way.node).some(isMake24Overshoot),
  割って戻す: (way) =>
    listMake24NodesWithin(way.node).some(isMake24DividedProduct),
  入れ子: (way) => hasMake24NestedProduct(listMake24NodesWithin(way.node)),
  分数を通る: (way) => findLightestMake24Path(way.node).passesFraction === 1,
  何もしない部分がある: (way) => way.idleParts.length > 0,
  共通の数でくくれる: hasMake24CommonFactor,
} as const satisfies Record<string, (way: Make24Way) => boolean>;

type VerifiedProblem = {
  problem: Make24Problem;
  wayCount: number;
  easiest: Make24EasiestWay;
  analysis: Extract<Make24DifficultyAnalysis, { status: "analyzed" }>;
};

function printTable(
  header: readonly string[],
  rows: readonly (readonly string[])[],
): void {
  console.log(`| ${header.join(" | ")} |`);
  console.log(`|${header.map(() => " --- |").join("")}`);
  for (const row of rows) {
    console.log(`| ${row.join(" | ")} |`);
  }
}

function printStatistics(
  problemsByLevel: ReadonlyMap<Make24Difficulty, readonly VerifiedProblem[]>,
): void {
  const levels = [...problemsByLevel];
  const header = ["量", ...levels.map(([id]) => `L${id}`)];
  const measures = {
    最初の計算を外す回数の平均: ({ analysis }) =>
      measureMake24AverageFirstCalculationMisses(analysis.features),
    "24に届く最初の計算": ({ analysis }) =>
      analysis.features.reachableFirstCalculationCount,
    選べる最初の計算: ({ analysis }) => analysis.features.firstCalculationCount,
    作り方の数: ({ wayCount }) => wayCount,
    "式の数・記号・かっこの数": ({ analysis }) =>
      analysis.features.writtenTokenCount,
    途中の最大の数: ({ easiest }) =>
      findLightestMake24Path(easiest.way.node).peak,
    いちばん大きい手元の数: ({ problem }) => Math.max(...problem.numbers),
  } as const satisfies Record<string, (verified: VerifiedProblem) => number>;

  console.log("\n## 分布。10 / 50 / 90 パーセンタイル（最小〜最大）");
  printTable(header, [
    ["件数", ...levels.map(([, problems]) => String(problems.length))],
    [
      "形の段",
      ...levels.map(([, problems]) =>
        countBy(problems.map(({ easiest }) => `段${easiest.formStage}`)),
      ),
    ],
    ...Object.entries(measures).map(([label, measure]) => [
      label,
      ...levels.map(([, problems]) =>
        describeDistribution(problems.map(measure)),
      ),
    ]),
  ]);

  console.log("\n## いちばん気づきやすい作り方で使う考え方の割合");
  printTable(
    header,
    Object.entries(ideaTests).map(([label, hasIdea]) => [
      label,
      ...levels.map(([, problems]) =>
        formatShare(
          problems.filter(({ easiest }) => hasIdea(easiest.way)).length,
          problems.length,
        ),
      ),
    ]),
  );
}

function printNaivePlay(
  problemsByLevel: ReadonlyMap<Make24Difficulty, readonly VerifiedProblem[]>,
  countPerLevel: number,
): void {
  console.log(
    `\n## 素朴な解き方（各レベル先頭 ${countPerLevel}問まで、試して戻す解き方は1問 ${naiveTrialsPerProblem}回）`,
  );
  const policies = {
    頭の中で片っ端から計算する: "exhaustive",
    "24の約数が残る計算から試す": "target-divisors",
  } as const satisfies Record<string, Make24SweepPolicy>;
  printTable(
    ["解き方", "量", ...[...problemsByLevel].map(([id]) => `L${id}`)],
    [
      [
        "でたらめに式を書く",
        "10本以内に24になる",
        ...[...problemsByLevel.values()].map((problems) => {
          const chances = problems
            .slice(0, countPerLevel)
            .map(
              ({ problem }) =>
                1 - (1 - measureMake24RandomPlayChance(problem.numbers)) ** 10,
            );
          return formatShare(
            chances.reduce((sum, chance) => sum + chance, 0),
            chances.length,
          );
        }),
      ],
      ...Object.entries(policies).flatMap(([label, policy]) => {
        const resultsByLevel = [...problemsByLevel.values()].map((problems) =>
          problems.slice(0, countPerLevel).flatMap(({ problem }) => {
            const random = createProblemSeededRandom(
              `naive-${policy}-${formatNumbers(problem)}`,
            );
            return Array.from({ length: naiveTrialsPerProblem }, () =>
              sweepMake24(problem.numbers, policy, random),
            );
          }),
        );
        return [
          ...[30, 90].map((limit) => [
            label,
            `${limit}回の計算以内に解ける`,
            ...resultsByLevel.map((results) =>
              formatShare(
                results.filter(
                  ({ calculationCount }) => calculationCount <= limit,
                ).length,
                results.length,
              ),
            ),
          ]),
          [
            label,
            "捨てた計算",
            ...resultsByLevel.map((results) =>
              describeDistribution(
                results.map(({ discardedCount }) => discardedCount),
              ),
            ),
          ],
        ];
      }),
    ],
  );
}

function printPoolSize(): void {
  const json = readFileSync(outputPath);
  const count = 2_000;
  const startedAt = performance.now();
  for (let index = 0; index < count; index += 1) {
    const { id } = difficultyLevels[index % difficultyLevels.length]!;
    selectMake24ProblemForDifficulty(id, `verify-${index}`);
  }
  const milliseconds = (performance.now() - startedAt) / count;
  console.log(
    `\nJSON ${json.length.toLocaleString()} B、gzip ${gzipSync(json).length.toLocaleString()} B、選択 ${milliseconds.toFixed(4)}ms/問`,
  );
}

function verifyPool(naiveCountPerLevel: number): void {
  const startedAt = performance.now();
  const failures: string[] = [];
  const playedBySeed = new Map(
    listEveryProblem().map((problem) => [
      formatNumbers(problem),
      { problem, ...analyzeByPlaying(problem) },
    ]),
  );
  const guideSeeds = new Set(
    Object.values(make24GuideExampleProblems).map(formatNumbers),
  );
  const problemsByLevel = new Map<Make24Difficulty, VerifiedProblem[]>();
  const pooledSeeds = new Set<string>();
  const clashCounts: string[] = [];

  for (const { id } of difficultyLevels) {
    const verified: VerifiedProblem[] = [];
    const looks = new Set<string>();
    for (const entry of listMake24PoolEntries(id)) {
      const { problem } = toMake24PooledProblem(entry);
      const seed = formatNumbers(problem);
      assertMake24Problem(problem);
      const played = playedBySeed.get(seed);
      if (played?.analysis.status !== "analyzed") {
        failures.push(`L${id} ${seed}: 24を作れない`);
        continue;
      }
      const { analysis, ways } = played;
      if (describeOutcome(analysis) !== id) {
        failures.push(`L${id} ${seed}: 分類 ${describeOutcome(analysis)}`);
      }
      if (toPoolEntry(problem, analysis).join() !== entry.join()) {
        failures.push(`L${id} ${seed}: 作業の量が違う`);
      }
      if (pooledSeeds.has(seed)) {
        failures.push(`L${id} ${seed}: 同じ問題がある`);
      }
      if (guideSeeds.has(seed)) {
        failures.push(`L${id} ${seed}: 遊び方かチュートリアルの例`);
      }
      const easiest = getEasiestWay(ways);
      const look = getMake24WayLook(easiest.way);
      if (looks.has(look)) {
        failures.push(`L${id} ${seed}: 打ち消す数だけが違う問題がある`);
      }
      pooledSeeds.add(seed);
      looks.add(look);
      verified.push({
        problem,
        wayCount: ways.length,
        easiest,
        analysis,
      });
    }
    problemsByLevel.set(id, verified);

    const candidates = verified.map(({ problem, easiest }) => ({
      numbers: problem.numbers,
      easiestWay: easiest.way,
    }));
    const clashCount = candidates.filter(
      (candidate, index) =>
        countMake24OrderClashes(candidate, candidates.slice(0, index)) > 0,
    ).length;
    clashCounts.push(`L${id} ${clashCount}`);

    const omitted = [...playedBySeed].filter(
      ([seed, { analysis, ways }]) =>
        !pooledSeeds.has(seed) &&
        describeOutcome(analysis) === id &&
        !looks.has(getMake24WayLook(getEasiestWay(ways).way)),
    );
    if (verified.length < make24PoolMaximumCounts[id] && omitted.length > 0) {
      failures.push(
        `L${id}: 問題集に無い問題 ${omitted.map(([seed]) => seed).join(" ")}`,
      );
    }
  }

  const problemIds = difficultyLevels.flatMap(({ id }) =>
    listMake24PoolProblemIds(id),
  );
  if (new Set(problemIds).size !== problemIds.length) {
    failures.push("問題 ID が重なる");
  }

  console.log(
    `組 ${playedBySeed.size}: ${countBy([...playedBySeed.values()].map(({ analysis }) => describeOutcome(analysis)))}`,
  );
  printStatistics(problemsByLevel);
  console.log(`\n直前の問題と似ている問題 ${clashCounts.join("、")}`);
  printPoolSize();
  if (naiveCountPerLevel > 0) {
    printNaivePlay(problemsByLevel, naiveCountPerLevel);
  }
  console.log(
    `\n確かめた問題 ${problemIds.length}、${((performance.now() - startedAt) / 1000).toFixed(1)}秒`,
  );
  if (failures.length > 0) {
    console.error(`不一致 ${failures.length}\n${failures.join("\n")}`);
    process.exit(1);
  }
  console.log("不一致 0");
}

function readNaiveCount(): number {
  const index = Bun.argv.indexOf("--naive");
  if (index < 0) {
    return 0;
  }
  const count = Number(Bun.argv[index + 1]);
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError("--naive must be a positive integer");
  }
  return count;
}

if (Bun.argv.includes("--help")) {
  console.log(usage);
} else if (Bun.argv.includes("--verify")) {
  verifyPool(readNaiveCount());
} else {
  generatePool();
}
