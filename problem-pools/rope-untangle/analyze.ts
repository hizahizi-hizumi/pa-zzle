import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";
import { createProblemSeededRandom } from "@/games/problem-seed";
import { analyzeRopeUntangleDifficulty } from "@/games/rope-untangle/problem/difficulty-analysis";
import {
  createNaiveRopeSolver,
  type NaiveRopeStrategy,
} from "@/games/rope-untangle/problem/generation/naive-solver";
import { createRopeStateSpace } from "@/games/rope-untangle/problem/generation/rope-state-space";
import {
  listRopeUntanglePoolEntries,
  type RopeUntangleProblemPoolEntry,
  readRopeUntangleProblemFeatures,
  toRopeUntanglePooledProblem,
} from "@/games/rope-untangle/problem/problem-pool";
import type { RopeUntangleRopes } from "@/games/rope-untangle/puzzle/board";
import { doRopesCross } from "@/games/rope-untangle/puzzle/rules";
import { countOccurrences } from "../toolkit/counts";
import { readToolOptions } from "../toolkit/options";
import {
  correlateEnoughRanks,
  lowerQuantile,
  sortAscending,
} from "../toolkit/statistics";
import { defineWorkers, isWorkerProcess } from "../toolkit/workers";

const defaultAttempts = 20;
/** 最短手数のこの倍で打ち切る。 */
const moveLimitRatio = 3;
const solvedRatios = [1, 1.5, 2, 3] as const;

const usage = `Usage: bun run --cwd problem-pools analyze rope-untangle [options]

同梱の問題集の全問を分析し直し、レベルごとの特徴の分布、素朴な解き方で解けた割合、特徴どうしの順位相関を出す。

Options:
  --per-level <n>  各レベルの先頭 n 問だけを調べる (default: 全問)
  --attempts <n>   素朴な解き方を1問に何回ずつ当てるか (default: ${defaultAttempts})
  --jobs <n>       並列ワーカー数 (default: 3)`;

const options = readToolOptions(usage, {
  values: ["per-level", "attempts", "jobs"],
});

const strategies = [
  ["でたらめ", { kind: "random" }],
  ["色だけ", { kind: "untangling" }],
  ["1手先", { kind: "lookahead", moveCount: 1 }],
  ["2手先", { kind: "lookahead", moveCount: 2 }],
  ["3手先", { kind: "lookahead", moveCount: 3 }],
] as const satisfies readonly (readonly [string, NaiveRopeStrategy])[];

type NaiveResult = {
  /** `solvedRatios` の順に、最短手数のその倍までに解けた割合。 */
  solvedShares: number[];
  /** 手数を最短手数で割った値の中央値。解けなかった回は打ち切った手数で数える。 */
  moveRatio: number;
};

type MeasuredProblem = {
  difficulty: DifficultyLevel;
  text: string;
  features: {
    ropeCount: number;
    crossingCount: number;
    pinnedEndCount: number;
    holeCount: number;
    lookahead: number;
    lookaheadByObstruction: number;
    setAside: number;
    minimumMoveCount: number;
    firstMoveCount: number;
    coveringChain: number;
  };
  naive: NaiveResult[];
};

type Job = {
  difficulty: DifficultyLevel;
  entry: RopeUntangleProblemPoolEntry;
  attempts: number;
};

/** 上に重なるロープをたどって、いちばん長い連なりの本数。 */
function measureCoveringChain(ropes: RopeUntangleRopes): number {
  const lengths: number[] = [];
  ropes.forEach((rope, index) => {
    const covered = ropes
      .slice(0, index)
      .flatMap((lower, lowerIndex) =>
        doRopesCross(rope, lower) ? [lengths[lowerIndex]!] : [],
      );
    lengths.push(1 + Math.max(0, ...covered));
  });
  return Math.max(...lengths);
}

function measureProblem({ difficulty, entry, attempts }: Job): MeasuredProblem {
  const [text, minimumMoveCount] = entry;
  const { problem } = toRopeUntanglePooledProblem(entry);
  const analysis = analyzeRopeUntangleDifficulty(problem);
  if (analysis.status !== "analyzed") {
    throw new Error(`${text}: ${analysis.status}`);
  }
  const space = createRopeStateSpace(problem.board, problem.initialRopes);
  const solve = createNaiveRopeSolver(space);
  const {
    holeCount,
    lookaheadMoveCounts,
    lookaheadByObstruction,
    setAsideMoveCounts,
  } = analysis.features;
  return {
    difficulty,
    text,
    features: {
      ...readRopeUntangleProblemFeatures(problem),
      holeCount,
      lookahead: lookaheadMoveCounts.byCrossings,
      lookaheadByObstruction,
      setAside: setAsideMoveCounts.byCrossings,
      minimumMoveCount,
      firstMoveCount: space.listMoves(space.start).nexts.length,
      coveringChain: measureCoveringChain(problem.initialRopes),
    },
    naive: strategies.map(([label, strategy]) => {
      const random = createProblemSeededRandom(`${text}:${label}`);
      const results = Array.from({ length: attempts }, () =>
        solve(strategy, minimumMoveCount * moveLimitRatio, random),
      );
      return {
        solvedShares: solvedRatios.map(
          (ratio) =>
            results.filter(
              ({ solved, moveCount }) =>
                solved && moveCount <= minimumMoveCount * ratio,
            ).length / attempts,
        ),
        moveRatio: lowerQuantile(
          sortAscending(
            results.map(({ moveCount }) => moveCount / minimumMoveCount),
          ),
          0.5,
        ),
      };
    }),
  };
}

const workers = defineWorkers(import.meta.url, { measureProblem });

const featureLabels = {
  ropeCount: "ロープ",
  crossingCount: "重なり",
  pinnedEndCount: "動かせない端",
  holeCount: "穴",
  lookahead: "先読みの手数",
  lookaheadByObstruction: "先読みの手数（上が空いても良いと見る）",
  setAside: "どける手",
  minimumMoveCount: "最短手数",
  firstMoveCount: "始めに打てる手",
  coveringChain: "押さえの連なり",
} as const satisfies Record<keyof MeasuredProblem["features"], string>;

const featureNames = Object.keys(
  featureLabels,
) as (keyof MeasuredProblem["features"])[];

function describeQuantiles(
  values: readonly number[],
  format: (value: number) => string,
): string {
  const sorted = sortAscending(values);
  const [minimum, low, middle, high, maximum] = [0, 0.1, 0.5, 0.9, 1].map(
    (ratio) => format(lowerQuantile(sorted, ratio)),
  );
  return `${low}/${middle}/${high}（${minimum}〜${maximum}）`;
}

function formatShare(share: number): string {
  return `${Math.round(share * 100)}%`;
}

function printTable(
  columns: readonly string[],
  rows: readonly (readonly string[])[],
): void {
  for (const cells of [columns, columns.map(() => "---"), ...rows]) {
    console.log(`| ${cells.join(" | ")} |`);
  }
}

/** 2手先を試す人が、最短手数の2倍までに解けた割合。解けにくさを比べるときの代表に使う。 */
function getTwoAheadShare({ naive }: MeasuredProblem): number {
  return naive[strategies.findIndex(([label]) => label === "2手先")]!
    .solvedShares[solvedRatios.indexOf(2)]!;
}

function printReport(problems: readonly MeasuredProblem[]): void {
  const byLevel = difficultyLevels.map(({ id }) =>
    problems.filter(({ difficulty }) => difficulty === id),
  );
  const levelColumns = difficultyLevels.map(({ id }) => `L${id}`);

  console.log("\n## 特徴の分布（10/50/90 パーセンタイル（最小〜最大））");
  printTable(
    ["特徴", ...levelColumns],
    featureNames.map((name) => [
      featureLabels[name],
      ...byLevel.map((level) =>
        describeQuantiles(
          level.map(({ features }) => features[name]),
          String,
        ),
      ),
    ]),
  );

  console.log("\n## 値ごとの問題数");
  printTable(
    ["特徴", ...levelColumns],
    featureNames.map((name) => [
      featureLabels[name],
      ...byLevel.map((level) =>
        countOccurrences(
          level.map(({ features }) => features[name]),
          { numeric: true },
        )
          .map(([value, count]) => `${value}: ${count}`)
          .join("、"),
      ),
    ]),
  );

  console.log(
    `\n## 素朴な解き方で解けた割合（問題ごとの割合の 10/50/90 パーセンタイル（最小〜最大））`,
  );
  printTable(
    ["解き方", "手数の上限", ...levelColumns],
    strategies.flatMap(([label], strategyIndex) => [
      ...solvedRatios.map((ratio, ratioIndex) => [
        label,
        `最短の${ratio}倍`,
        ...byLevel.map((level) =>
          describeQuantiles(
            level.map(
              ({ naive }) => naive[strategyIndex]!.solvedShares[ratioIndex]!,
            ),
            formatShare,
          ),
        ),
      ]),
      [
        label,
        "手数 ÷ 最短",
        ...byLevel.map((level) =>
          describeQuantiles(
            level.map(({ naive }) => naive[strategyIndex]!.moveRatio),
            (value) => value.toFixed(2),
          ),
        ),
      ],
    ]),
  );

  for (const name of ["minimumMoveCount", "holeCount"] as const) {
    console.log(
      `\n## ${featureLabels[name]}をそろえたときの、2手先を試す人が最短の2倍までに解けた割合の中央値（問題数）`,
    );
    const values = countOccurrences(
      problems.map(({ features }) => features[name]),
      { numeric: true },
    ).map(([value]) => Number(value));
    printTable(
      [featureLabels[name], ...levelColumns],
      values.map((value) => [
        String(value),
        ...byLevel.map((level) => {
          const shares = level
            .filter(({ features }) => features[name] === value)
            .map(getTwoAheadShare);
          return shares.length === 0
            ? "—"
            : `${formatShare(lowerQuantile(sortAscending(shares), 0.5))}（${shares.length}）`;
        }),
      ]),
    );
  }

  console.log("\n## レベルの中の順位相関（— は、どちらかの値が1種類だけ）");
  const comparedValues = [
    ...featureNames.map(
      (name) =>
        [
          featureLabels[name],
          ({ features }: MeasuredProblem) => features[name],
        ] as const,
    ),
    ...strategies
      .slice(1)
      .map(
        ([label], index) =>
          [
            `${label}で解けない`,
            ({ naive }: MeasuredProblem) =>
              -naive[index + 1]!.solvedShares[solvedRatios.indexOf(2)]!,
          ] as const,
      ),
  ];
  printTable(
    ["組", ...levelColumns],
    comparedValues.flatMap(([label, getValue], index) =>
      comparedValues
        .slice(index + 1)
        .map(([otherLabel, getOtherValue]) => [
          `${label} × ${otherLabel}`,
          ...byLevel.map(
            (level) =>
              correlateEnoughRanks(
                level.map(getValue),
                level.map(getOtherValue),
              )?.toFixed(2) ?? "—",
          ),
        ]),
    ),
  );

  console.log("\n## レベルとの順位相関");
  const levelNumbers = problems.map(({ difficulty }) => Number(difficulty));
  printTable(
    ["特徴", "順位相関"],
    comparedValues.map(([label, getValue]) => [
      label,
      correlateEnoughRanks(levelNumbers, problems.map(getValue))?.toFixed(2) ??
        "—",
    ]),
  );
}

if (isWorkerProcess()) {
  await workers.serve();
} else {
  const perLevel = options.readPositiveInteger(
    "per-level",
    Number.MAX_SAFE_INTEGER,
  );
  const attempts = options.readPositiveInteger("attempts", defaultAttempts);
  printReport(
    await workers.runInProcesses(
      "measureProblem",
      difficultyLevels.flatMap(({ id }) =>
        listRopeUntanglePoolEntries(id)
          .slice(0, perLevel)
          .map((entry) => ({ difficulty: id, entry, attempts })),
      ),
      options.readPositiveInteger("jobs", 3),
    ),
  );
}
