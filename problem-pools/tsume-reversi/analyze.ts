import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";
import { createProblemSeededRandom } from "@/games/problem-seed";
import { analyzeTsumeReversiDifficulty } from "@/games/tsume-reversi/problem/difficulty-analysis";
import {
  measureTsumeReversiNaiveClearRate,
  type TsumeReversiNaiveWay,
  type TsumeReversiTrialResult,
  tryTsumeReversiWithUndo,
  tsumeReversiNaiveWays,
} from "@/games/tsume-reversi/problem/generation/naive-play";
import { TsumeReversiReadingTree } from "@/games/tsume-reversi/problem/generation/reading-tree";
import { TSUME_REVERSI_PLAYING_STYLE_COUNT } from "@/games/tsume-reversi/problem/generation/self-play";
import {
  listTsumeReversiPoolEntries,
  readTsumeReversiProblemFeatures,
  type TsumeReversiProblemPoolEntry,
  toTsumeReversiPooledProblem,
} from "@/games/tsume-reversi/problem/problem-pool";
import { isTsumeReversiCorner } from "@/games/tsume-reversi/puzzle/board";
import { countOccurrences } from "../toolkit/counts";
import { readToolOptions } from "../toolkit/options";
import {
  correlateEnoughRanks,
  interpolatedQuantile,
  sortAscending,
} from "../toolkit/statistics";
import { defineWorkers, isWorkerProcess } from "../toolkit/workers";

const defaultTrialCount = 5;
/** 待ったで試す人が、解けなくても止める、置いた石の数。 */
const placementLimit = 300;
/** 図鑑で、白い石の数をまとめる幅。 */
const whiteStoneBinWidth = 3;

const usage = `Usage: bun run --cwd problem-pools analyze tsume-reversi [options]

同梱の問題集の全問で、先を読まない解き方と、待ったで試す解き方が通る割合、始めの手の偏り、図鑑の特徴の分かれ方を出す。

Options:
  --trials <n>   待ったで試す解き方を、1問で繰り返す回数 (default: ${defaultTrialCount})
  --jobs <n>     並列ワーカー数 (default: 4)`;

const options = readToolOptions(usage, { values: ["trials", "jobs"] });

const trialOrders = {
  乱数の順: { triesGlanceFirst: false },
  一目の手の順: { triesGlanceFirst: true },
} as const;

type TrialOrder = keyof typeof trialOrders;

const trialOrderNames = Object.keys(trialOrders) as TrialOrder[];

type FirstMove = { isRight: boolean; passesWhite: boolean; isCorner: boolean };

type AnalyzedEntry = {
  clearRates: Record<TsumeReversiNaiveWay, number>;
  trials: Record<TrialOrder, TsumeReversiTrialResult[]>;
  firstMoves: FirstMove[];
  readPositionCount: number;
  blackTurnCount: number;
  emptyCornerCount: number;
  whiteStoneCount: number;
  playingStyle: number;
};

function analyzeEntry({
  entry,
  trialCount,
}: {
  entry: TsumeReversiProblemPoolEntry;
  trialCount: number;
}): AnalyzedEntry {
  const [gameIndex, encodedBoard, blackTurnCount] = entry;
  const { problem } = toTsumeReversiPooledProblem(entry);
  const analysis = analyzeTsumeReversiDifficulty(problem);
  if (analysis.status !== "analyzed") {
    throw new Error(`解けない問題がある: ${encodedBoard}`);
  }
  const tree = new TsumeReversiReadingTree();
  const start = tree.getPosition(problem.initialBoard);

  function repeatTrials(order: TrialOrder): TsumeReversiTrialResult[] {
    return Array.from({ length: trialCount }, (_, trial) =>
      tryTsumeReversiWithUndo(tree, start, {
        ...trialOrders[order],
        placementLimit,
        random: createProblemSeededRandom(`${encodedBoard}:${order}:${trial}`),
      }),
    );
  }

  return {
    clearRates: Object.fromEntries(
      tsumeReversiNaiveWays.map((way) => [
        way,
        measureTsumeReversiNaiveClearRate(tree, start, way),
      ]),
    ) as Record<TsumeReversiNaiveWay, number>,
    trials: {
      乱数の順: repeatTrials("乱数の順"),
      一目の手の順: repeatTrials("一目の手の順"),
    },
    firstMoves: tree.judgeBlackMoves(start).map(({ move, next, isRight }) => ({
      isRight,
      passesWhite:
        !next.isAllBlack &&
        !tree.canMove(next, "white") &&
        tree.canMove(next, "black"),
      isCorner: isTsumeReversiCorner(move.cellIndex),
    })),
    readPositionCount: analysis.features.readPositionCount,
    blackTurnCount,
    ...readTsumeReversiProblemFeatures(problem),
    playingStyle: gameIndex % TSUME_REVERSI_PLAYING_STYLE_COUNT,
  };
}

const workers = defineWorkers(import.meta.url, { analyzeEntry });

type AnalyzedLevel = {
  difficulty: DifficultyLevel;
  entries: readonly AnalyzedEntry[];
};

function formatPercent(part: number, whole: number): string {
  return whole === 0 ? "-" : `${((100 * part) / whole).toFixed(0)}%`;
}

function describeDistribution(values: readonly number[]): string {
  const sorted = sortAscending(values);
  return [0.1, 0.5, 0.9]
    .map((ratio) => Number(interpolatedQuantile(sorted, ratio).toFixed(1)))
    .join("/");
}

function printLevelTable(
  levels: readonly AnalyzedLevel[],
  rows: readonly (readonly [
    label: string,
    describe: (entries: readonly AnalyzedEntry[]) => string,
  ])[],
): void {
  console.log(
    `| | ${levels.map(({ difficulty }) => `L${difficulty}`).join(" | ")} |`,
  );
  console.log(`|---|${levels.map(() => "---").join("|")}|`);
  for (const [label, describe] of rows) {
    console.log(
      `| ${label} | ${levels.map(({ entries }) => describe(entries)).join(" | ")} |`,
    );
  }
}

function printNaivePlay(levels: readonly AnalyzedLevel[]): void {
  console.log(
    "## 先を読まない解き方（必ず解ける問題の割合。かっこは、同じ良さの手を乱数で選んで解ける割合の平均。D1）",
  );
  printLevelTable(
    levels,
    tsumeReversiNaiveWays.map((way) => [
      way,
      (entries) => {
        const rates = entries.map(({ clearRates }) => clearRates[way]);
        const mean = rates.reduce((sum, rate) => sum + rate, 0) / rates.length;
        return `${formatPercent(rates.filter((rate) => rate === 1).length, rates.length)}（${(100 * mean).toFixed(1)}%）`;
      },
    ]),
  );
  console.log(
    `\n## 待ったで試す解き方（10/50/90。${placementLimit} 個置いたら止める。D1）`,
  );
  printLevelTable(
    levels,
    trialOrderNames.flatMap((order) => {
      function describeTrials(
        read: (trial: TsumeReversiTrialResult, entry: AnalyzedEntry) => number,
      ) {
        return (entries: readonly AnalyzedEntry[]) =>
          describeDistribution(
            entries.flatMap((entry) =>
              entry.trials[order].map((trial) => read(trial, entry)),
            ),
          );
      }
      return [
        [
          `${order}: 置いた石`,
          describeTrials(({ placedCount }) => placedCount),
        ],
        [
          `${order}: 置いた石 ÷ 手数`,
          describeTrials(
            ({ placedCount }, { blackTurnCount }) =>
              placedCount / blackTurnCount,
          ),
        ],
        [`${order}: 待った`, describeTrials(({ undoCount }) => undoCount)],
        [
          `${order}: はずれの手`,
          describeTrials(({ wrongMoveCount }) => wrongMoveCount),
        ],
        [
          `${order}: 止めるまでに解けた`,
          (entries: readonly AnalyzedEntry[]) => {
            const trials = entries.flatMap((entry) => entry.trials[order]);
            return formatPercent(
              trials.filter(({ cleared }) => cleared).length,
              trials.length,
            );
          },
        ],
      ] as const;
    }),
  );
}

function printFirstMoves(levels: readonly AnalyzedLevel[]): void {
  function describeRightShare(
    matches: (move: FirstMove) => boolean,
  ): (entries: readonly AnalyzedEntry[]) => string {
    return (entries) => {
      const moves = entries
        .flatMap(({ firstMoves }) => firstMoves)
        .filter(matches);
      const right = moves.filter(({ isRight }) => isRight);
      return `${formatPercent(right.length, moves.length)}（${right.length}/${moves.length}）`;
    };
  }

  console.log("\n## 始めの手が正しい割合");
  printLevelTable(levels, [
    ["置ける所全部", describeRightShare(() => true)],
    [
      "直後に白が休みになる手",
      describeRightShare(({ passesWhite }) => passesWhite),
    ],
    [
      "直後に白が打てる手",
      describeRightShare(({ passesWhite }) => !passesWhite),
    ],
    ["角に置く手", describeRightShare(({ isCorner }) => isCorner)],
    [
      "白が休みになる手のある問題",
      (entries) =>
        formatPercent(
          entries.filter(({ firstMoves }) =>
            firstMoves.some(({ passesWhite }) => passesWhite),
          ).length,
          entries.length,
        ),
    ],
  ]);
}

function printShares(
  levels: readonly AnalyzedLevel[],
  read: (entry: AnalyzedEntry) => string | number,
): void {
  for (const { difficulty, entries } of levels) {
    const shares = countOccurrences(entries.map(read), { numeric: true }).map(
      ([value, count]) => `${value}: ${formatPercent(count, entries.length)}`,
    );
    console.log(`- L${difficulty}: ${shares.join("、")}`);
  }
}

function printProblemFeatures(levels: readonly AnalyzedLevel[]): void {
  console.log("\n## 対局の打ち方の番号ごとの割合（E2）");
  printShares(levels, ({ playingStyle }) => playingStyle);
  console.log("\n## 空いている角ごとの割合（図鑑の特徴）");
  printShares(levels, ({ emptyCornerCount }) => emptyCornerCount);
  console.log(
    `\n## 白い石を幅 ${whiteStoneBinWidth} でまとめた割合（図鑑の特徴）`,
  );
  printShares(levels, ({ whiteStoneCount }) => {
    const minimum =
      Math.floor(whiteStoneCount / whiteStoneBinWidth) * whiteStoneBinWidth;
    return `${minimum}〜${minimum + whiteStoneBinWidth - 1}`;
  });
  console.log("\n## 図鑑の特徴の順位相関");
  const features = [
    ["空いている角", "emptyCornerCount"],
    ["白い石", "whiteStoneCount"],
  ] as const;
  const loads = [
    ["読む局面", "readPositionCount"],
    ["手数", "blackTurnCount"],
  ] as const;
  printLevelTable(
    levels,
    features.flatMap(([featureLabel, feature]) =>
      loads.map(
        ([loadLabel, load]) =>
          [
            `${featureLabel}と${loadLabel}`,
            (entries: readonly AnalyzedEntry[]) =>
              correlateEnoughRanks(
                entries.map((entry) => entry[feature]),
                entries.map((entry) => entry[load]),
              )?.toFixed(2) ?? "-",
          ] as const,
      ),
    ),
  );
}

async function analyzePool(): Promise<void> {
  const trialCount = options.readPositiveInteger("trials", defaultTrialCount);
  const jobs = difficultyLevels.flatMap(({ id }) =>
    listTsumeReversiPoolEntries(id).map((entry) => ({
      difficulty: id,
      entry,
      trialCount,
    })),
  );
  const results = await workers.runInProcesses(
    "analyzeEntry",
    jobs,
    options.readPositiveInteger("jobs", 4),
  );
  const levels = difficultyLevels.map(({ id }) => ({
    difficulty: id,
    entries: results.filter((_, index) => jobs[index]!.difficulty === id),
  }));
  printNaivePlay(levels);
  printFirstMoves(levels);
  printProblemFeatures(levels);
}

if (isWorkerProcess()) {
  await workers.serve();
} else {
  await analyzePool();
}
