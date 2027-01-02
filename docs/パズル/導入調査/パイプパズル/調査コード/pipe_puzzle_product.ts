/**
 * 製品のコードと同梱した問題集で、基準時間の係数と、水の色を変える間を測る。条件と結果は「パイプパズル実装前提調査.md」の「実装で確定した差分」。
 *
 * リポジトリの直下で `bun docs/パズル/導入調査/パイプパズル/調査コード/pipe_puzzle_product.ts <base-time | share | water-color>`
 */
import { difficultyLevels } from "../../../../../frontend/src/games/difficulty";
import {
  analyzePipePuzzleDifficulty,
  listPipePuzzleAnswerTurns,
} from "../../../../../frontend/src/games/pipe-puzzle/problem/difficulty-analysis";
import {
  listPipePuzzlePoolEntries,
  toPipePuzzlePooledProblem,
} from "../../../../../frontend/src/games/pipe-puzzle/problem/problem-pool";
import { getNextPipeTurn } from "../../../../../frontend/src/games/pipe-puzzle/puzzle/pipe";
import { listPipePuzzleWaterSteps } from "../../../../../frontend/src/games/pipe-puzzle/puzzle/rules";
import { createProblemSeededRandom } from "../../../../../frontend/src/games/problem-seed";

type Problem = ReturnType<typeof readProblem>;
type Level = (typeof difficultyLevels)[number]["id"];

function readProblem(
  entry: ReturnType<typeof listPipePuzzlePoolEntries>[number],
  level: Level,
) {
  const { problem, workload } = toPipePuzzlePooledProblem(entry, level);
  const { board, initialTurns } = problem;
  const analysis = analyzePipePuzzleDifficulty(board);
  if (analysis.status !== "analyzed") {
    throw new Error(entry[1]);
  }
  const answerTurns = listPipePuzzleAnswerTurns(board, analysis.trace);
  return {
    board,
    initialTurns,
    answerTurns,
    requiredTurnCount: workload.requiredTurnCount,
    trialPipeCount: workload.trialPipeCount,
    turnedPipeCount: answerTurns.filter((turn, i) => turn !== initialTurns[i])
      .length,
    trialCount: analysis.trace.trials.length,
    shapeReadingCount: analysis.trace.shapeReadingCount,
  };
}

/** 各レベルの先頭から `step` 問おき。 */
function readLevels(step: number): { level: Level; problems: Problem[] }[] {
  return difficultyLevels.map(({ id }) => ({
    level: id,
    problems: listPipePuzzlePoolEntries(id)
      .filter((_, index) => index % step === 0)
      .map((entry) => readProblem(entry, id)),
  }));
}

function quantile(values: readonly number[], ratio: number): number {
  const sorted = values.toSorted((left, right) => left - right);
  return sorted[
    Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))
  ]!;
}

function median(values: readonly number[]): number {
  const sorted = values.toSorted((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]!
    : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** 解く速さをばらつかせた1,000人の模型で、基準時間の式を比べる。秒数の範囲はどれも仮定。 */
function compareBaseTimes(): void {
  const levels = readLevels(20);
  // 初めの秒、必要な回数1回、頭に置くパイプ1本、輪・閉じた形を見る1回
  const formulas = [
    [15, 1.2, 4, 0],
    [10, 1.2, 4, 0],
    [10, 1.2, 3, 0],
    [10, 1.2, 0, 0],
    [15, 1.2, 4, 4],
    [10, 1.2, 3, 5],
  ] as const;
  const random = createProblemSeededRandom("score");
  const pick = (low: number, high: number) => low * (high / low) ** random();
  const people = Array.from({ length: 1000 }, () => ({
    start: pick(4, 15),
    movePerPipe: pick(0.35, 0.8),
    perTurn: pick(0.15, 0.35),
    lookPerCell: pick(0.3, 1.2),
    perShapeReading: pick(2, 10),
    searchPerTrial: pick(2, 12),
    perTrialPipe: pick(1, 5),
  }));
  console.log(
    "| 初めの秒・回数・頭・輪 | レベルの間の開き 50/90% | L1〜L5 の比の中央値 |\n|---|---|---|",
  );
  for (const [start, perTurn, perTrialPipe, perShape] of formulas) {
    const gaps: number[] = [];
    const ratiosByLevel = levels.map((): number[] => []);
    for (const person of people) {
      const medians = levels.map(({ problems }) =>
        quantile(
          problems.map((problem) => {
            const solveSeconds =
              person.start +
              person.movePerPipe * problem.turnedPipeCount +
              person.perTurn * problem.requiredTurnCount +
              person.lookPerCell * problem.board.pipes.length +
              person.perShapeReading * problem.shapeReadingCount +
              person.searchPerTrial * problem.trialCount +
              person.perTrialPipe * problem.trialPipeCount;
            return (
              solveSeconds /
              (start +
                perTurn * problem.requiredTurnCount +
                perTrialPipe * problem.trialPipeCount +
                perShape * problem.shapeReadingCount)
            );
          }),
          0.5,
        ),
      );
      const mean = medians.reduce((sum, value) => sum + value, 0) / 5;
      gaps.push((Math.max(...medians) - Math.min(...medians)) / mean);
      medians.forEach((value, index) => {
        ratiosByLevel[index]!.push(value / mean);
      });
    }
    console.log(
      `| ${start}・${perTurn}・${perTrialPipe}・${perShape} | ${quantile(gaps, 0.5).toFixed(2)} / ${quantile(gaps, 0.9).toFixed(2)} | ${ratiosByLevel.map((ratios) => quantile(ratios, 0.5).toFixed(2)).join("・")} |`,
    );
  }
}

/** 全問で、基準時間に占める項の割合と、必要な回数を1回0.5秒で押すだけの時間。 */
function printShares(): void {
  console.log(
    "| L | 基準時間 | 初めの10秒 | 必要な回数 | 頭に置くパイプ | 押すだけ | 基準時間に占める割合 |\n|---|---|---|---|---|---|---|",
  );
  for (const { level, problems } of readLevels(1)) {
    const rows = problems.map(({ requiredTurnCount, trialPipeCount }) => {
      const base = 10 + 1.2 * requiredTurnCount + 4 * trialPipeCount;
      return {
        base,
        start: 10 / base,
        turns: (1.2 * requiredTurnCount) / base,
        trials: (4 * trialPipeCount) / base,
        press: 0.5 * requiredTurnCount,
        pressRatio: (0.5 * requiredTurnCount) / base,
      };
    });
    const seconds = (key: "base" | "press") =>
      `${median(rows.map((row) => row[key])).toFixed(0)}秒`;
    const percent = (key: "start" | "turns" | "trials" | "pressRatio") =>
      `${(median(rows.map((row) => row[key])) * 100).toFixed(0)}%`;
    console.log(
      `| ${level} | ${seconds("base")} | ${percent("start")} | ${percent("turns")} | ${percent("trials")} | ${seconds("press")} | ${percent("pressRatio")} |`,
    );
  }
}

/** 水の出る所から外へ、1本ずつ答えの向きまで迷わず回す人で、回す途中だけ水の色が付くか消えるマスを数える。 */
function countPassingColors(): void {
  console.log("| L | 途中だけ色の変わるマス 最小 / 中央 / 最大 |\n|---|---|");
  for (const { level, problems } of readLevels(5)) {
    const counts = problems.map(({ board, initialTurns, answerTurns }) => {
      const readWet = (turns: readonly number[]) =>
        listPipePuzzleWaterSteps(board, turns).map((step) => step !== null);
      const steps = listPipePuzzleWaterSteps(board, answerTurns);
      const order = [...steps.keys()].sort(
        (left, right) => steps[left]! - steps[right]!,
      );
      const turns = [...initialTurns];
      let passingCount = 0;
      for (const cell of order) {
        const before = readWet(turns);
        const changed = new Set<number>();
        while (turns[cell] !== answerTurns[cell]) {
          turns[cell] = getNextPipeTurn(board.pipes[cell]!, turns[cell]!);
          readWet(turns).forEach((wet, index) => {
            if (wet !== before[index]) {
              changed.add(index);
            }
          });
        }
        const after = readWet(turns);
        passingCount += [...changed].filter(
          (index) => after[index] === before[index],
        ).length;
      }
      return passingCount;
    });
    console.log(
      `| ${level} | ${Math.min(...counts)} / ${median(counts)} / ${Math.max(...counts)} |`,
    );
  }
}

const commands = {
  "base-time": compareBaseTimes,
  share: printShares,
  "water-color": countPassingColors,
};
const command = commands[process.argv[2] as keyof typeof commands];
if (!command) {
  throw new Error(`使い方: ${Object.keys(commands).join(" | ")}`);
}
command();
