import {
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
} from "@/games/difficulty";
import {
  assessLightsOffDifficulty,
  lightsOffLevelCombinations,
} from "@/games/lights-off/difficulty";
import {
  analyzeLightsOffDifficulty,
  type LightsOffDifficultyFeatures,
} from "@/games/lights-off/problem/difficulty-analysis";
import {
  type CellSet,
  countCells,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  createLightsOffReader,
  type LightsOffReadingStyle,
} from "@/games/lights-off/problem/generation/human-solver";
import {
  lightsOffNaivePolicies,
  playLightsOffNaively,
} from "@/games/lights-off/problem/generation/naive-solver";
import { listLightsOffProcedures } from "@/games/lights-off/problem/generation/procedure";
import { createLightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";
import type { LightsOffProblem } from "@/games/lights-off/problem/problem";
import {
  type LightsOffProblemPoolEntry,
  listLightsOffPoolEntries,
  toLightsOffPooledProblem,
} from "@/games/lights-off/problem/problem-pool";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import { createProblemSeededRandom } from "@/games/problem-seed";
import { countOccurrences } from "../toolkit/counts";
import { readToolOptions } from "../toolkit/options";
import { interpolatedQuantile } from "../toolkit/statistics";
import { defineWorkers, isWorkerProcess } from "../toolkit/workers";

const triesPerPolicy = 5;
/** 素朴な解き方を打ち切る回数は、最少の数のこの倍まで。 */
const pressLimitRatio = 10;
const nearMinimumRatio = 1.5;

const usage = `Usage: bun run --cwd problem-pools analyze lights-off [options]

同梱の問題集で、数え方・盤の向き・読み方を変えたときにレベルと読む量がどう変わるか（A3・B3・D3）と、読まずに押す解き方で消えるか（D1）を調べる。
素朴な解き方は1問に${triesPerPolicy}回ずつ当て、最少の数の${pressLimitRatio}倍まで押して打ち切る。

Options:
  --per-level <n>    各レベルの先頭から調べる問題数 (default: 全部)
  --jobs <n>         並列ワーカー数 (default: 4)`;

const options = readToolOptions(usage, { values: ["per-level", "jobs"] });

const readingStyles = {
  "1か所ずつ押して読み直す": { pressesOneByOne: true },
  "残り2で、2か所の跡も見分ける": { recognizesPairs: true },
  固まりの数を残りの数と比べない: { comparesGroupsWithRemaining: false },
} as const satisfies Record<string, LightsOffReadingStyle>;

/** 手がかりの使い方が違う人。同じ問題を、深さと重さがどれだけ違う読みで解くかを比べる。 */
const readers = {
  点いているマスだけを使う人: { usesUnlitCells: false },
  難易度を決める読み方の人: {},
  押さないマスを覚えておく人: { remembersRefuted: true },
  固まりを減らさない押しも除く人: {
    remembersRefuted: true,
    excludesIdlePresses: true,
  },
} as const satisfies Record<string, LightsOffReadingStyle>;

const shortcutReader = "手順で消えない問題しか出ないと気づいた人";

type Job = { difficulty: DifficultyLevel; entry: LightsOffProblemPoolEntry };

type Play = {
  policy: string;
  solved: boolean;
  pressRatio: number;
  undoCount: number;
};

type AnalyzedProblem = Job & {
  pressCount: number;
  holeCount: number;
  /** 読み方ごとの、分類し直した結果。 */
  levelByStyle: Record<string, string>;
  /** 人ごとの、段ごとの深さと重さ。読み切れなければ `null`。 */
  stepsByReader: Record<string, { depth: number; cost: number }[] | null>;
  isSameInEveryDirection: boolean;
  shortcutTotalCost: number | null;
  plays: Play[];
};

function turnProblem(
  { board, initialLights }: LightsOffProblem,
  isFlipped: boolean,
): LightsOffProblem {
  const { size, holeCellIndices } = board;
  function turnCell(cellIndex: number): number {
    const row = Math.floor(cellIndex / size);
    const column = cellIndex % size;
    return isFlipped
      ? row * size + (size - 1 - column)
      : column * size + (size - 1 - row);
  }
  const lights = initialLights.map(() => false);
  initialLights.forEach((lit, cellIndex) => {
    lights[turnCell(cellIndex)] = lit;
  });
  return {
    board: {
      size,
      holeCellIndices: holeCellIndices
        .map(turnCell)
        .sort((left, right) => left - right),
    },
    initialLights: lights,
  };
}

function describeLevel(
  problem: LightsOffProblem,
  style?: LightsOffReadingStyle,
): string {
  const assessment = assessLightsOffDifficulty(
    analyzeLightsOffDifficulty(problem, style),
  );
  return assessment.status === "classified"
    ? assessment.difficulty
    : assessment.status;
}

/** 手順で消えないことから、向きごとに、手順で押さないマスのどれかは必ず答えに入る。 */
function listShortcutClues(
  difficulty: DifficultyLevel,
  problem: LightsOffProblem,
): CellSet[] {
  const { firstPassDirectionCount, memorizedProcedureDirectionCount } =
    lightsOffLevelCombinations[difficulty];
  const procedures = listLightsOffProcedures(
    createLightsOffReadingBoard(problem.board),
  );
  if (!isInNumericRange(1, memorizedProcedureDirectionCount)) {
    return procedures.map(({ behindHoleCells }) => behindHoleCells);
  }
  return isInNumericRange(1, firstPassDirectionCount)
    ? []
    : procedures.map(({ skippedCells }) => skippedCells);
}

/** 読みの深さ・固まりとの差・入口・段の数え方で決まるレベル。 */
function matchesReading(
  features: LightsOffDifficultyFeatures,
  difficulty: DifficultyLevel,
): boolean {
  const combination = lightsOffLevelCombinations[difficulty];
  return (
    [
      "readingDepth",
      "hiddenPressCount",
      "entryCount",
      "unlitStepCount",
      "stopCount",
      "heaviestStepCost",
    ] as const
  ).every((key) => isInNumericRange(features[key], combination[key]));
}

function analyzeProblem({ difficulty, entry }: Job): AnalyzedProblem {
  const { problem, minimumPressCount } = toLightsOffPooledProblem(entry);
  const levelByStyle: Record<string, string> = Object.fromEntries(
    Object.entries(readingStyles).map(([name, style]) => [
      name,
      describeLevel(problem, style),
    ]),
  );
  let shortcutTotalCost: number | null = null;
  const clues = listShortcutClues(difficulty, problem);
  if (clues.length > 0) {
    const analysis = analyzeLightsOffDifficulty(problem, {
      pressedAtLeastOnce: clues,
    });
    const isSame =
      analysis.status === "analyzed" &&
      matchesReading(analysis.features, difficulty);
    levelByStyle[shortcutReader] = isSame ? difficulty : "other";
    shortcutTotalCost =
      analysis.status === "analyzed" ? analysis.features.totalCost : null;
  }
  const turned = turnProblem(problem, false);
  const board = createLightsOffReadingBoard(problem.board);
  const initialLights = toCellSet(
    listFlaggedLightsOffCells(problem.initialLights),
  );
  const stepsByReader = Object.fromEntries(
    Object.entries(readers).map(([name, style]) => {
      const { solved, steps } = createLightsOffReader(board, style).trace(
        initialLights,
        minimumPressCount,
      );
      return [
        name,
        solved ? steps.map(({ depth, cost }) => ({ depth, cost })) : null,
      ];
    }),
  );
  const plays = lightsOffNaivePolicies.flatMap((policy) =>
    Array.from({ length: triesPerPolicy }, (_, attempt): Play => {
      const play = playLightsOffNaively(policy, {
        board,
        initialLights,
        minimumPressCount,
        random: createProblemSeededRandom(
          `lights-off-naive:${entry[0]}:${policy}:${attempt}`,
        ),
        pressLimit: minimumPressCount * pressLimitRatio,
      });
      return {
        policy,
        solved: play.solved,
        pressRatio: play.pressCount / minimumPressCount,
        undoCount: play.undoCount,
      };
    }),
  );
  return {
    difficulty,
    entry,
    pressCount: minimumPressCount,
    holeCount: problem.board.size ** 2 - countCells(board.pressableCells),
    levelByStyle,
    stepsByReader,
    isSameInEveryDirection: [turned, turnProblem(problem, true)].every(
      (other) => describeLevel(other) === difficulty,
    ),
    shortcutTotalCost,
    plays,
  };
}

const workers = defineWorkers(import.meta.url, { analyzeProblem });

function formatPercent(count: number, total: number): string {
  return `${((100 * count) / total).toFixed(0)}%`;
}

function describeDistribution(values: readonly number[]): string {
  const sorted = [...values].sort((left, right) => left - right);
  return [0.1, 0.5, 0.9]
    .map((ratio) => interpolatedQuantile(sorted, ratio).toFixed(1))
    .join("/");
}

function printStyleTable(problems: readonly AnalyzedProblem[]): void {
  console.log(
    "## 読み方を変えたときに、同じレベルのままの割合（A3・D3。括弧は、そうでない問題の行き先）",
  );
  const styles = [...Object.keys(readingStyles), shortcutReader];
  for (const style of styles) {
    const cells = difficultyLevels.flatMap(({ id }) => {
      const levels = problems
        .filter(({ difficulty }) => difficulty === id)
        .flatMap(({ levelByStyle }) => levelByStyle[style] ?? []);
      if (levels.length === 0) {
        return [];
      }
      const moved = countOccurrences(levels.filter((level) => level !== id));
      const destinations = moved
        .map(([level, count]) => `${level} ${count}`)
        .join("、");
      return `L${id} ${formatPercent(levels.filter((level) => level === id).length, levels.length)}${destinations ? `（${destinations}）` : ""}`;
    });
    console.log(`- ${style}: ${cells.join("、")}`);
  }
  console.log(
    `- 盤を回す・裏返すとレベルが変わる問題: ${problems.filter(({ isSameInEveryDirection }) => !isSameInEveryDirection).length}`,
  );
}

function printReaderTable(problems: readonly AnalyzedProblem[]): void {
  console.log(
    "\n## 手がかりの使い方が違う人の読み（A3・B3。深さは問題の数、ほかは10/50/90）",
  );
  console.log("| 人 | L | 深さ | 2手先以上の段の数 | 重さ | 合計 |");
  console.log("|---|---|---|---|---|---|");
  for (const reader of Object.keys(readers)) {
    for (const { id } of difficultyLevels) {
      const traces = problems
        .filter(({ difficulty }) => difficulty === id)
        .map(({ stepsByReader }) => stepsByReader[reader] ?? null);
      const solved = traces.filter((steps) => steps !== null);
      const depths = countOccurrences(
        traces.map((steps) =>
          steps === null
            ? "読み切れない"
            : `${Math.max(...steps.map(({ depth }) => depth))}手先`,
        ),
      )
        .map(([depth, count]) => `${depth} ${count}`)
        .join("、");
      const deepStepCounts = solved.map(
        (steps) => steps.filter(({ depth }) => depth >= 2).length,
      );
      const heaviestCosts = solved.map((steps) =>
        Math.max(...steps.map(({ cost }) => cost)),
      );
      const totalCosts = solved.map((steps) =>
        steps.reduce((sum, { cost }) => sum + cost, 0),
      );
      console.log(
        `| ${reader} | ${id} | ${depths} | ${[deepStepCounts, heaviestCosts, totalCosts].map((values) => (values.length > 0 ? describeDistribution(values) : "-")).join(" | ")} |`,
      );
    }
  }
}

function printShortcutTable(problems: readonly AnalyzedProblem[]): void {
  console.log(`\n## ${shortcutReader}の読み（D3）`);
  for (const { id } of difficultyLevels) {
    const own = problems.filter(
      ({ difficulty, shortcutTotalCost }) =>
        difficulty === id && shortcutTotalCost !== null,
    );
    if (own.length === 0) {
      continue;
    }
    const describeSame = (keyOf: (problem: AnalyzedProblem) => number) =>
      [...Map.groupBy(own, keyOf)]
        .sort(([left], [right]) => left - right)
        .map(
          ([key, group]) =>
            `${key} ${formatPercent(group.filter(({ levelByStyle }) => levelByStyle[shortcutReader] === id).length, group.length)}`,
        )
        .join("、");
    console.log(
      `- L${id}: 合計 ${describeDistribution(own.map(({ shortcutTotalCost }) => shortcutTotalCost!))}、同じレベルのままの割合 押す数ごと ${describeSame(({ pressCount }) => pressCount)} / 穴の数ごと ${describeSame(({ holeCount }) => holeCount)}`,
    );
  }
}

function printNaiveTable(problems: readonly AnalyzedProblem[]): void {
  console.log(
    `\n## 素朴な解き方（D1。1問 ${triesPerPolicy} 回、最少の数の ${pressLimitRatio} 倍で打ち切り）`,
  );
  console.log(
    `| 解き方 | L | 解けた割合 | 最少の3倍まで | 最少の${nearMinimumRatio}倍まで | 解けたときの押す回数÷最少 | 戻した回数の平均 |`,
  );
  console.log("|---|---|---|---|---|---|---|");
  for (const policy of lightsOffNaivePolicies) {
    for (const { id } of difficultyLevels) {
      const plays = problems
        .filter(({ difficulty }) => difficulty === id)
        .flatMap((problem) => problem.plays)
        .filter((play) => play.policy === policy);
      const solved = plays.filter((play) => play.solved);
      const countWithin = (ratio: number) =>
        solved.filter(({ pressRatio }) => pressRatio <= ratio).length;
      const undoAverage =
        plays.reduce((sum, { undoCount }) => sum + undoCount, 0) /
        Math.max(plays.length, 1);
      console.log(
        `| ${policy} | ${id} | ${formatPercent(solved.length, plays.length)} | ${formatPercent(countWithin(3), plays.length)} | ${formatPercent(countWithin(nearMinimumRatio), plays.length)} | ${solved.length > 0 ? describeDistribution(solved.map(({ pressRatio }) => pressRatio)) : "-"} | ${undoAverage.toFixed(1)} |`,
      );
    }
  }
}

async function analyzePool(): Promise<void> {
  const perLevel = options.readPositiveInteger(
    "per-level",
    Number.MAX_SAFE_INTEGER,
  );
  const jobs = difficultyLevels.flatMap(({ id }) =>
    listLightsOffPoolEntries(id)
      .slice(0, perLevel)
      .map((entry): Job => ({ difficulty: id, entry })),
  );
  const problems = await workers.runInProcesses(
    "analyzeProblem",
    jobs,
    options.readPositiveInteger("jobs", 4),
  );
  printStyleTable(problems);
  printReaderTable(problems);
  printShortcutTable(problems);
  printNaiveTable(problems);
}

if (isWorkerProcess()) {
  await workers.serve();
} else {
  await analyzePool();
}
